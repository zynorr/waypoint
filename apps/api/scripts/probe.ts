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

import { toDecimalString } from "@waypoint/core";
import type { Asset, Network, PriceQuote, Seller } from "@waypoint/core";

import { migrate, openDatabase } from "../src/db.ts";
import { probeEndpoint } from "../src/probe.ts";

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

const KNOWN_ASSETS: Record<Network, Asset> = {
  "stellar:testnet": {
    code: "USDC",
    contract: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
    decimals: 7,
  },
  "stellar:mainnet": {
    code: "USDC",
    contract: "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
    decimals: 7,
  },
};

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

const existing = db.prepare("SELECT price_history_json FROM sellers WHERE id = ?");

let verified = 0;
let pending = 0;
let unreachable = 0;

for (const candidate of candidates) {
  const outcome = await probeEndpoint(candidate.endpoint);

  // The asset must be one we actually know. An unrecognised contract is not a
  // price we can render, so it cannot be listed as verified.
  const known = KNOWN_ASSETS[candidate.network];
  const asset = outcome.terms?.assetContract === known.contract ? known : null;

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

  const listable = outcome.status === "verified" && price !== null && outcome.terms !== null;
  const status: Seller["status"] = listable
    ? "verified"
    : outcome.status === "verified"
      ? "pending"
      : outcome.status;

  const probe = {
    ...outcome.probe,
    // The genuine payload, unmodified. The UI shows this rather than our
    // normalised summary, because a label that says "the 402 body" must be the
    // 402 body. Both live sellers put the terms in a header, so the source is
    // recorded too.
    challengeRaw: outcome.raw,
    ...(price && outcome.terms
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
  const prior = (existing.get(candidate.id) as { price_history_json: string | null } | undefined)
    ?.price_history_json;
  let history: Array<{ observedAt: string; price: PriceQuote }> = [];
  if (prior) {
    try {
      history = JSON.parse(prior) as typeof history;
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
    price?.amount ?? "0",
    price?.asset.code ?? known.code,
    price?.asset.contract ?? known.contract,
    price?.asset.decimals ?? known.decimals,
    outcome.terms?.payTo ?? "",
    2,
    probe.probedAt,
    JSON.stringify(probe),
    null,
    JSON.stringify(history),
    candidate.repoUrl ?? null,
    candidate.docsUrl ?? null,
  );

  if (status === "verified") verified += 1;
  else if (status === "pending") pending += 1;
  else unreachable += 1;

  const note =
    listable && price !== null
      ? `verified ${price.amount} ${price.asset.code}`
      : `${status}: ${probe.error ?? "no usable challenge"}`;
  console.log(`[probe] ${candidate.id} -> ${note}`);
}

console.log(`[probe] verified ${verified}, pending ${pending}, unreachable ${unreachable}`);
db.close();

