#!/usr/bin/env node
/**
 * Probes candidate endpoints and updates the registry.
 *
 *   npm run probe                 # every candidate in candidates.json
 *   npm run probe -- --only <id>   # a single candidate
 *
 * A candidate is only listed after it answers HTTP 402 with a Stellar `exact`
 * challenge that yields network, payTo, asset contract and amount. Everything
 * else is recorded as `unreachable` (wrong status / no connection) or `pending`
 * (answered 402 but the terms were not usable), with the raw body kept.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { ALLOWLISTED_TOKENS, toDecimalString, tokenMap } from "@waypoint/core";
import type { Asset, Network, PriceQuote } from "@waypoint/core";

import { migrate, openDatabase } from "../src/db.ts";
import { beat } from "../src/heartbeat.ts";
import { probeEndpoint } from "../src/probe.ts";
import { deriveStatus, ratioToUptime } from "../src/status.ts";

// Same `.env` loading as `ingest`: DATABASE_URL may be set there, and a worker
// that silently used a different database than the API would be very confusing.
// A loop, not one try block: each file is optional independently.
for (const file of [
  path.resolve(process.cwd(), "../../.env"),
  path.resolve(process.cwd(), ".env"),
]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // no .env at this location; nothing to load
  }
}

interface Candidate {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  category: string;
  network: Network;
  repoUrl?: string;
  docsUrl?: string;
}

interface CandidatesFile {
  _note?: string;
  candidates?: Candidate[];
}

// Contract addresses come from `@waypoint/core`, the same place the ingest
// worker reads them. A duplicated USDC address is exactly the bug that produces
// plausible, wrong attribution.
const DEFAULT_ASSET: Record<Network, Asset> = {
  "stellar:testnet": requireToken("stellar:testnet"),
  "stellar:mainnet": requireToken("stellar:mainnet"),
};

function requireToken(network: Network): Asset {
  const [first] = ALLOWLISTED_TOKENS[network];
  if (first === undefined) {
    throw new Error(`no allowlisted token for ${network}`);
  }
  return first;
}

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? fallback : (process.argv[index + 1] ?? fallback);
}

const onlyIndex = process.argv.indexOf("--only");
const only = onlyIndex === -1 ? null : (process.argv[onlyIndex + 1] ?? null);

const file = path.resolve(process.cwd(), "candidates.json");
if (!existsSync(file)) {
  console.error(`[probe] no candidates file at ${file}`);
  process.exit(1);
}

const parsed = JSON.parse(readFileSync(file, "utf8")) as CandidatesFile;
const all = parsed.candidates ?? [];
const candidates = only ? all.filter((c) => c.id === only) : all;

if (candidates.length === 0) {
  console.log(`[probe] 0 candidate(s) to examine${only ? ` for --only ${only}` : ""}.`);
  console.log(
    "[probe] Waypoint lists nothing it has not probed. Add endpoints to\n" +
      "        apps/api/candidates.json — each needs a real URL that answers 402.",
  );
  process.exit(0);
}

const db = openDatabase(
  path.resolve(process.cwd(), process.env.DATABASE_URL?.replace(/^file:/, "") ?? "./waypoint.db"),
);
migrate(db);

const upsert = db.prepare(
  `INSERT INTO sellers (
     id, network, name, description, endpoint, category, status,
     price_amount, price_code, price_contract, price_decimals, pay_to,
     x402_version, last_probe_at, last_probe_json, uptime_json,
     price_history_json, repo_url, docs_url, is_self
   ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)
   ON CONFLICT(id) DO UPDATE SET
     network=excluded.network, name=excluded.name, description=excluded.description,
     endpoint=excluded.endpoint, category=excluded.category, status=excluded.status,
     price_amount=excluded.price_amount, price_code=excluded.price_code,
     price_contract=excluded.price_contract, price_decimals=excluded.price_decimals,
     pay_to=excluded.pay_to, x402_version=excluded.x402_version,
     last_probe_at=excluded.last_probe_at, last_probe_json=excluded.last_probe_json,
     uptime_json=excluded.uptime_json, price_history_json=excluded.price_history_json`,
);

const existing = db.prepare(
  `SELECT price_history_json, price_amount, price_code, price_contract, price_decimals, pay_to
     FROM sellers WHERE id = ?`,
);
const lastOkProbe = db.prepare(
  "SELECT MAX(probed_at) AS last FROM probe_results WHERE seller_id = ? AND ok = 1",
);
const tallyWindow = db.prepare(
  `SELECT COUNT(*) AS probes, COALESCE(SUM(ok), 0) AS ok
     FROM probe_results WHERE seller_id = ? AND probed_at >= ?`,
);
const insertProbe = db.prepare(
  `INSERT INTO probe_results (seller_id, probed_at, ok, http_status, latency_ms, error)
   VALUES (?,?,?,?,?,?)`,
);

const UPTIME_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

interface ExistingSeller {
  price_history_json: string | null;
  price_amount: string;
  price_code: string;
  price_contract: string;
  price_decimals: number;
  pay_to: string;
}

async function runPass(): Promise<void> {
  let verified = 0;
  let pending = 0;
  let unreachable = 0;

  for (const candidate of candidates) {
  const outcome = await probeEndpoint(candidate.endpoint);

  // The asset must be one we actually know. An unrecognised contract is not a
  // price we can render, so it cannot be listed as verified.
  const known = DEFAULT_ASSET[candidate.network];
  const asset =
    outcome.terms === null
      ? null
      : (tokenMap(candidate.network).get(outcome.terms.assetContract) ?? null);

  let price: PriceQuote | null = null;
  if (outcome.terms && asset) {
    try {
      price = {
        amount: toDecimalString(BigInt(outcome.terms.amountRaw), asset.decimals),
        asset,
      };
    } catch {
      price = null;
    }
  }

  const reached = outcome.probe.httpStatus !== 0;
  const ok = outcome.status === "verified" && price !== null && outcome.terms !== null;

  // Record the attempt before deriving status, so a first-ever success counts.
  insertProbe.run(
    candidate.id,
    outcome.probe.probedAt,
    ok ? 1 : 0,
    outcome.probe.httpStatus,
    outcome.probe.latencyMs,
    outcome.probe.error ?? null,
  );

  const prior = existing.get(candidate.id) as ExistingSeller | undefined;

  // A failed probe must not erase what an earlier one proved. Keep the last good
  // price and payTo; only the probe record advances.
  const carriedPrice: PriceQuote | null =
    prior && prior.pay_to !== "" && prior.price_amount !== "0"
      ? {
          amount: prior.price_amount,
          asset: {
            code: prior.price_code,
            contract: prior.price_contract,
            decimals: prior.price_decimals,
          },
        }
      : null;
  const effectivePrice = price ?? carriedPrice;
  const effectivePayTo = outcome.terms?.payTo ?? prior?.pay_to ?? "";

  const lastOk = (lastOkProbe.get(candidate.id) as { last: string | null } | undefined)?.last ?? null;
  const status = deriveStatus({
    lastOkAt: lastOk,
    latestReached: reached,
    everOk: lastOk !== null,
    now: Date.now(),
  });

  const cutoff = new Date(Date.now() - UPTIME_WINDOW_MS).toISOString();
  const tally = tallyWindow.get(candidate.id, cutoff) as
    | { probes: number; ok: number }
    | undefined;
  const uptime = ratioToUptime(
    tally === undefined
      ? null
      : { probes: tally.probes, ok: tally.ok, ratio: tally.ok / Math.max(1, tally.probes) },
    "7d",
  );

  const probe = {
    ...outcome.probe,
    // Only a successful attempt carries a challenge. On failure the record says
    // so, and the dialog reports that no payload was captured this time rather
    // than showing a stale one as if it were fresh.
    ...(ok && outcome.raw !== null ? { challengeRaw: outcome.raw } : {}),
    ...(ok && price && outcome.terms
      ? {
          challenge: {
            x402Version: 2,
            scheme: "exact" as const,
            network: outcome.terms.network,
            payTo: outcome.terms.payTo,
            price,
          },
        }
      : {}),
  };

  // Append to price history only when a price was actually read.
  let history: Array<{ observedAt: string; price: PriceQuote }> = [];
  if (prior?.price_history_json) {
    try {
      history = JSON.parse(prior.price_history_json) as typeof history;
    } catch {
      history = [];
    }
  }
  if (price) history = [...history, { observedAt: probe.probedAt, price }].slice(-50);

  upsert.run(
    candidate.id,
    candidate.network,
    candidate.name,
    candidate.description,
    candidate.endpoint,
    candidate.category,
    status,
    effectivePrice?.amount ?? "0",
    effectivePrice?.asset.code ?? known.code,
    effectivePrice?.asset.contract ?? known.contract,
    effectivePrice?.asset.decimals ?? known.decimals,
    effectivePayTo,
    2,
    probe.probedAt,
    JSON.stringify(probe),
    uptime === null ? null : JSON.stringify(uptime),
    JSON.stringify(history),
    candidate.repoUrl ?? null,
    candidate.docsUrl ?? null,
  );

  if (status === "verified") verified += 1;
  else if (status === "pending") pending += 1;
  else unreachable += 1;

  const uptimeNote = uptime
    ? `uptime ${(uptime.ratio * 100).toFixed(1)}% of ${uptime.probes} probe(s)`
    : "no history yet";
  const note =
    ok && price !== null
      ? `verified ${price.amount} ${price.asset.code} · ${uptimeNote}`
      : `${status}: ${probe.error ?? "no usable challenge"} · ${uptimeNote}`;
  console.log(`[probe] ${candidate.id} -> ${note}`);
  }

  console.log(`[probe] verified ${verified}, pending ${pending}, unreachable ${unreachable}`);
  // Publish that this pass ran, so `/health` can report whether the writers are
  // alive instead of leaving it to log archaeology.
  beat(db, "probe");
}

await runPass();

// `--watch` is the worker the landing page describes: it re-probes on an
// interval, so uptime accumulates from real observations and a seller that stops
// answering decays verified -> stale -> unreachable with nobody touching it.
if (process.argv.includes("--watch")) {
  const seconds = Number(arg("interval", "300"));
  const intervalMs = Math.max(10, Number.isFinite(seconds) ? seconds : 300) * 1000;
  console.log(`[probe] watching — re-probing every ${intervalMs / 1000}s. Ctrl-C to stop.`);

  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    try {
      await runPass();
    } catch (error) {
      // A failed pass must not kill the worker.
      console.error(
        `[probe] pass failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

db.close();

