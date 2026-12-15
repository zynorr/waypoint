#!/usr/bin/env node
/**
 * Fills the index from chain.
 *
 *   npm run ingest                       # testnet, last 2000 ledgers
 *   npm run ingest -- --network mainnet --lookback 5000
 *
 * Pipeline, all of it verified in docs/api-notes.md:
 *   getEvents (USDC SEP-41 contract) -> Horizon transaction + operations
 *   -> parseEnvelope(envelope_xdr) for fee-bump structure
 *   -> attributeTransaction() -> settlements table / rejected table
 *
 * Requires X402_FACILITATOR_<NET>_API_KEY. Without published signers nothing can
 * be attributed, so the script refuses rather than guessing.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import {
  attributeTransaction,
  buildSignerMap,
  discoverSigners,
  parseEnvelope,
  toBaseUnits,
  tokenMap,
  USDC_MAINNET,
  USDC_TESTNET,
} from "@waypoint/core";
import type { Network, ObservedTransaction } from "@waypoint/core";

import { migrate, openDatabase } from "../src/db.ts";
import { beat } from "../src/heartbeat.ts";

/* ------------------------------------------------------------------ config */

function loadDotEnv(file: string): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1];
    const value = (match[2] ?? "").replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : process.argv[index + 1];
  return value ?? fallback;
}

loadDotEnv(path.resolve(process.cwd(), "../../.env"));
loadDotEnv(path.resolve(process.cwd(), ".env"));

const NETWORK_KEY = arg("network", process.env.STELLAR_NETWORK === "mainnet" ? "mainnet" : "testnet");
const LOOKBACK = Number(arg("lookback", "2000"));
const MAX_TX = Number(arg("max-tx", "120"));
/** How many of a facilitator's signers to sample for transaction history. */
const SIGNER_SAMPLE = Number(arg("signers", "8"));

interface FacilitatorSpec {
  name: string;
  /** Base URL; discovery appends /supported. */
  url: string;
  /** Env var holding the bearer token, when the facilitator requires one. */
  apiKeyEnv?: string;
}

interface NetworkConfig {
  network: Network;
  rpc: string;
  horizon: string;
  usdc: string;
  facilitators: FacilitatorSpec[];
}

const CONFIG: Record<string, NetworkConfig> = {
  testnet: {
    network: "stellar:testnet",
    rpc: "https://soroban-testnet.stellar.org",
    horizon: "https://horizon-testnet.stellar.org",
    usdc: USDC_TESTNET.contract,
    facilitators: [
      {
        name: "OpenZeppelin Relayer",
        url: "https://channels.openzeppelin.com/x402/testnet",
        apiKeyEnv: "X402_FACILITATOR_TESTNET_API_KEY",
      },
      {
        // Public: /supported needs no token. Publishes 25+ signers under a
        // `stellar:*` wildcard and declares extensions: ["bazaar"].
        // Verified 2026-12-12.
        name: "Rail402",
        url: "https://testnet.rail402.dev",
      },
    ],
  },
  mainnet: {
    network: "stellar:mainnet",
    rpc: "https://mainnet.sorobanrpc.com",
    horizon: "https://horizon.stellar.org",
    usdc: USDC_MAINNET.contract,
    facilitators: [
      {
        name: "OpenZeppelin Relayer",
        url: "https://channels.openzeppelin.com/x402",
        apiKeyEnv: "X402_FACILITATOR_MAINNET_API_KEY",
      },
      // Rail402's mainnet base URL is not verified, so it is deliberately absent
      // rather than guessed. Add it once /supported has been seen to answer.
    ],
  },
};

function requireConfig(key: string): NetworkConfig {
  const found = CONFIG[key];
  if (!found) {
    console.error(`unknown --network "${key}" (expected testnet or mainnet)`);
    process.exit(1);
  }
  return found;
}

const cfg = requireConfig(NETWORK_KEY);

/* -------------------------------------------------------------------- rpc */

async function rpc<T>(method: string, params: unknown): Promise<T> {
  const res = await fetch(cfg.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  // RPC surfaces failures as HTTP errors *and* as a JSON-RPC `error` member; check
  // both, so a 429 or a 503 is reported as itself instead of a JSON parse error.
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`${method}: HTTP ${res.status} from ${cfg.rpc}${detail ? ` — ${detail.slice(0, 200)}` : ""}`);
  }
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  if (json.result === undefined) throw new Error(`${method}: empty result`);
  return json.result;
}

interface SorobanEvent {
  id: string;
  ledger: number;
  ledgerClosedAt: string;
  txHash: string;
  topic: string[];
}

interface EventsPage {
  events: SorobanEvent[];
  cursor?: string;
  latestLedger: number;
}

/** Pages a contract's events. `startLedger` must be omitted once a cursor exists. */
async function fetchEvents(startLedger: number, maxPages: number): Promise<SorobanEvent[]> {
  const collected: SorobanEvent[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < maxPages; page += 1) {
    const params: Record<string, unknown> = {
      filters: [{ type: "contract", contractIds: [cfg.usdc] }],
      pagination: cursor ? { cursor, limit: 100 } : { limit: 100 },
    };
    if (!cursor) params.startLedger = startLedger;

    const result = await rpc<EventsPage>("getEvents", params);
    collected.push(...result.events);
    if (!result.cursor || result.events.length === 0) break;
    cursor = result.cursor;
  }

  return collected;
}

/**
 * Every transaction a given signer participated in — which, for a fee-bump
 * facilitator, includes the settlements it paid the fee for.
 *
 * This is the targeted source. Scanning all USDC events instead means examining
 * hundreds of unrelated transfers to find one sponsored payment.
 */
async function fetchSignerTransactions(signer: string, maxPages: number): Promise<string[]> {
  const hashes: string[] = [];
  const seen = new Set<string>();
  let url: string | null = `${cfg.horizon}/accounts/${signer}/transactions?order=desc&limit=200`;

  for (let page = 0; page < maxPages && url; page += 1) {
    const res = await fetch(url);
    if (!res.ok) {
      // A signer that has never submitted anything 404s. Not an error.
      if (res.status !== 404) {
        console.warn(`[ingest] Horizon ${res.status} for ${signer} history`);
      }
      break;
    }
    const body = (await res.json()) as {
      _embedded?: { records?: Array<{ hash: string }> };
      _links?: { next?: { href: string } };
    };
    for (const record of body._embedded?.records ?? []) {
      if (seen.has(record.hash)) continue;
      seen.add(record.hash);
      hashes.push(record.hash);
    }
    url = body._links?.next?.href ?? null;
  }

  return hashes;
}

/* --------------------------------------------------------------- horizon */

interface HorizonTx {
  hash: string;
  ledger: number;
  created_at: string;
  successful: boolean;
  source_account: string;
  envelope_xdr: string;
}

interface HorizonOperation {
  type: string;
  parameters?: Array<{ type: string; value: string }>;
}

async function fetchTransaction(hash: string): Promise<ObservedTransaction | null> {
  const txRes = await fetch(`${cfg.horizon}/transactions/${hash}`);
  if (!txRes.ok) {
    // Horizon intermittently 400s on hashes it has not indexed yet. Skipping is
    // correct: the next run will pick it up.
    return null;
  }
  const tx = (await txRes.json()) as HorizonTx;

  const opsRes = await fetch(`${cfg.horizon}/transactions/${hash}/operations`);
  if (!opsRes.ok) return null;
  const ops = (await opsRes.json()) as { _embedded?: { records?: HorizonOperation[] } };

  const envelope = parseEnvelope(tx.envelope_xdr, cfg.network);

  return {
    hash: tx.hash,
    network: cfg.network,
    ledger: tx.ledger,
    closedAt: tx.created_at,
    successful: tx.successful,
    sourceAccount: envelope.sourceAccount,
    feeAccount: envelope.feeAccount,
    feeBump: envelope.feeBump,
    operations: (ops._embedded?.records ?? [])
      .filter((op) => op.type === "invoke_host_function")
      .map((op) => ({
        type: op.type,
        parameters: (op.parameters ?? []).map((p) => ({ type: p.type, value: p.value })),
      })),
  };
}

/* ------------------------------------------------------------------- run */

async function main(): Promise<void> {
  const health = await rpc<{ latestLedger: number; oldestLedger?: number }>("getHealth", {});
  const latest = health.latestLedger;
  const oldest = health.oldestLedger ?? latest - 120_960;
  const start = Math.max(oldest, latest - LOOKBACK);
  console.log(`[ingest] ${cfg.network} ledgers ${start}..${latest} (retention floor ${oldest})`);

  // Discover every configured facilitator. A missing API key skips that one
  // rather than aborting the run — Rail402 needs no token, OpenZeppelin does.
  const discoveries: Array<Awaited<ReturnType<typeof discoverSigners>>> = [];
  for (const spec of cfg.facilitators) {
    const apiKey = spec.apiKeyEnv ? (process.env[spec.apiKeyEnv] ?? "") : "";
    if (spec.apiKeyEnv !== undefined && apiKey === "") {
      console.warn(
        `[ingest] skipping ${spec.name}: ${spec.apiKeyEnv} is not set ` +
          `(testnet keys: curl https://channels.openzeppelin.com/testnet/gen)`,
      );
      continue;
    }
    try {
      const discovery = await discoverSigners({
        name: spec.name,
        url: spec.url,
        network: cfg.network,
        ...(apiKey !== "" ? { apiKey } : {}),
      });
      discoveries.push(discovery);
      console.log(
        `[ingest] ${spec.name}: ${discovery.signers.length} signer(s) from ${discovery.source}`,
      );
    } catch (error) {
      console.warn(
        `[ingest] ${spec.name} unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  if (discoveries.length === 0) {
    console.error("[ingest] no facilitator could be queried, so nothing can be attributed.");
    process.exit(1);
  }

  const signers = buildSignerMap(discoveries);
  console.log(`[ingest] ${signers.size} distinct signer(s) across ${discoveries.length} facilitator(s)`);

  const tokens = tokenMap(cfg.network);

  const source = arg("source", "signer");
  const candidates: string[] = [];

  if (source === "events") {
    // Broad scan: every USDC transfer, most of which have nothing to do with a
    // facilitator. Useful for cross-checking coverage, wasteful for finding
    // settlements.
    const events = await fetchEvents(start, 6);
    console.log(`[ingest] ${events.length} contract event(s) retrieved`);

    // The docs explicitly say to deduplicate on the event `id`; several events
    // can belong to one transaction.
    const seenEvents = new Set<string>();
    const seenHashes = new Set<string>();
    for (const event of events) {
      if (seenEvents.has(event.id)) continue;
      seenEvents.add(event.id);
      if (seenHashes.has(event.txHash)) continue;
      seenHashes.add(event.txHash);
      candidates.push(event.txHash);
    }
  } else {
    // Targeted: the facilitator's own history already contains the settlements
    // it paid the fee for. Rail402 publishes 25+ signers, so the sample is
    // capped to bound the number of Horizon calls in one run.
    const signerList = [...signers.keys()].slice(0, SIGNER_SAMPLE);
    console.log(
      `[ingest] sampling ${signerList.length} of ${signers.size} signer(s) (--signers to change)`,
    );
    for (const signer of signerList) {
      const found = await fetchSignerTransactions(signer, 1);
      if (found.length > 0) {
        console.log(`[ingest] ${signer.slice(0, 8)}… -> ${found.length} transaction(s)`);
      }
      candidates.push(...found);
    }
  }

  const hashes = [...new Set(candidates)];
  console.log(`[ingest] ${hashes.length} unique transaction(s) to examine (source: ${source})`);

  const db = openDatabase(path.resolve(process.cwd(), process.env.DATABASE_URL?.replace(/^file:/, "") ?? "./waypoint.db"));
  migrate(db);

  const now = new Date().toISOString();
  const insertSettlement = db.prepare(
    `INSERT OR REPLACE INTO settlements (
       tx_hash, network, ledger, closed_at, facilitator_name, fee_account,
       channel_source, amount, amount_raw, asset_code, asset_contract,
       asset_decimals, from_account, to_account, seller_id, confidence,
       fee_bump, inner_function, contract_id, signer_matched, ingested_at
     ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  );
  const insertRejected = db.prepare(
    // Upsert, not INSERT OR IGNORE: the row should explain why the *current*
    // predicate rejects this transaction. If the verdict changes — a new branch, a
    // token added to or removed from the allowlist — the stored reason must follow
    // it, otherwise the audit trail describes a filter that no longer exists.
    `INSERT INTO rejected (
       network, tx_hash, observed_at, facilitator_name, fee_account,
       reason, detail, ingested_at
     ) VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(network, tx_hash) DO UPDATE SET
       observed_at=excluded.observed_at,
       facilitator_name=excluded.facilitator_name,
       fee_account=excluded.fee_account,
       reason=excluded.reason,
       detail=excluded.detail,
       ingested_at=excluded.ingested_at`,
  );

  let settlements = 0;
  let rejected = 0;
  let ignored = 0;
  let unreadable = 0;

  for (const hash of hashes.slice(0, MAX_TX)) {
    const observed = await fetchTransaction(hash);
    if (!observed) {
      unreadable += 1;
      continue;
    }

    const outcome = attributeTransaction(observed, {
      network: cfg.network,
      signers,
      tokens,
    });

    if (outcome.kind === "ignored") {
      ignored += 1;
      continue;
    }

    if (outcome.kind === "rejected") {
      const r = outcome.rejection;
      const result = insertRejected.run(
        r.network,
        r.txHash,
        r.observedAt,
        r.facilitatorName,
        r.feeAccount,
        r.reason,
        r.detail,
        now,
      );
      if (result.changes > 0) rejected += 1;
      continue;
    }

    const s = outcome.settlement;
    let raw: string;
    try {
      raw = toBaseUnits(s.amount, s.asset.decimals).toString();
    } catch (error) {
      // Never store a settlement whose amount cannot be represented exactly.
      console.warn(`[ingest] skipping ${s.txHash}: ${(error as Error).message}`);
      continue;
    }

    insertSettlement.run(
      s.txHash,
      s.network,
      s.ledger,
      s.closedAt,
      s.facilitator.name,
      s.facilitator.feeAccount,
      s.channelSource,
      s.amount,
      raw,
      s.asset.code,
      s.asset.contract,
      s.asset.decimals,
      s.from,
      s.to,
      s.sellerId,
      s.confidence,
      s.evidence.feeBump ? 1 : 0,
      s.evidence.innerFunction,
      s.evidence.contractId,
      s.evidence.signerMatched ? 1 : 0,
      now,
    );
    settlements += 1;
  }

  db.prepare(
    `INSERT INTO ingest_state (network, cursor, last_ledger, updated_at)
     VALUES (?,?,?,?)
     ON CONFLICT(network) DO UPDATE SET cursor=excluded.cursor,
       last_ledger=excluded.last_ledger, updated_at=excluded.updated_at`,
  ).run(cfg.network, null, latest, now);

  // Join settlements to listed sellers by payout address. A settlement with no
  // matching listing stays unattributed — a real and common outcome, and the UI
  // renders it as such rather than guessing.
  const joined = db
    .prepare(
      `UPDATE settlements
          SET seller_id = (
            SELECT id FROM sellers WHERE sellers.pay_to = settlements.to_account LIMIT 1
          )
        WHERE seller_id IS NULL
          AND to_account IN (SELECT pay_to FROM sellers WHERE pay_to <> '')`,
    )
    .run();
  if (joined.changes > 0) {
    console.log(`[ingest] attributed ${joined.changes} settlement(s) to listed sellers by payTo`);
  }

  const totals = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM settlements WHERE network = ?) AS s,
              (SELECT COUNT(*) FROM rejected    WHERE network = ?) AS r`,
    )
    .get(cfg.network, cfg.network) as unknown as { s: number; r: number };

  console.log(
    `[ingest] new this run: ${settlements} settlement(s), ${rejected} rejection(s); ` +
      `ignored ${ignored}, unreadable ${unreadable}`,
  );
  console.log(`[ingest] index now holds: ${totals.s} settlement(s), ${totals.r} rejection(s)`);
  // A completed run is a real observation: `/health` reports it so a deployment
  // can tell "no new settlements yet" from "nobody is ingesting".
  beat(db, "ingest");
  db.close();
}

main().catch((error: unknown) => {
  console.error(`[ingest] failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
