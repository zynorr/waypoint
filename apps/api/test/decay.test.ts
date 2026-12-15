import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";

import { migrate } from "../src/db.ts";
import { getSeller, listSellers } from "../src/repo.ts";

/**
 * Decay is the promise the landing page makes: a seller that stops answering
 * becomes `stale` and then `unreachable` *without anyone touching it*.
 *
 * These tests age the probe history and read through the API layer, so they
 * prove the read-time derivation rather than the pure rule on its own.
 */

const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const MIN = 60_000;

function seed(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  migrate(db);
  db.prepare(
    `INSERT INTO sellers (
       id, network, name, description, endpoint, category, status,
       price_amount, price_code, price_contract, price_decimals, pay_to,
       x402_version, last_probe_at, last_probe_json, uptime_json,
       price_history_json, repo_url, docs_url, is_self
     ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
  ).run(
    "windy",
    "stellar:testnet",
    "Windy API",
    "Weather, per call.",
    "https://windy.example/quote",
    "weather",
    // Deliberately stored as verified: the API must not trust this.
    "verified",
    "0.001",
    "USDC",
    USDC,
    7,
    "GDHG4HY5Z2NEI3QAB4FDUBX4C4ONNYGVHCEQFUIOSSHHEQMJ5LGEHKRU",
    2,
    new Date().toISOString(),
    "{}",
    null,
    "[]",
    null,
    null,
  );
  return db;
}

function recordProbe(
  db: DatabaseSync,
  agedMs: number,
  ok: boolean,
  httpStatus: number,
): void {
  db.prepare(
    `INSERT INTO probe_results (seller_id, probed_at, ok, http_status, latency_ms, error)
     VALUES (?,?,?,?,?,?)`,
  ).run("windy", new Date(Date.now() - agedMs).toISOString(), ok ? 1 : 0, httpStatus, 120, ok ? null : "boom");
}

describe("read-time status derivation", () => {
  it("keeps a freshly probed seller verified even though the stored value is stale", () => {
    const db = seed();
    recordProbe(db, 2 * MIN, true, 402);
    const [seller] = listSellers(db, { network: "stellar:testnet" }).items;
    assert.equal(seller?.status, "verified");
  });

  it("ignores the stored 'verified' column and decays on its own", () => {
    const db = seed();
    // Last good probe 20 minutes ago: past the 15-minute verified window.
    recordProbe(db, 20 * MIN, true, 402);
    recordProbe(db, 5 * MIN, false, 0);
    const [seller] = listSellers(db, { network: "stellar:testnet" }).items;
    assert.equal(seller?.status, "stale");
  });

  it("decays to unreachable once the last good probe is beyond a day", () => {
    const db = seed();
    recordProbe(db, 26 * 60 * MIN, true, 402);
    const seller = getSeller(db, "windy", "stellar:testnet");
    assert.equal(seller?.status, "unreachable");
  });

  it("keeps the good history when the latest attempt failed", () => {
    const db = seed();
    recordProbe(db, 30 * MIN, true, 402); // still inside the 24h stale window
    recordProbe(db, 1 * MIN, false, 0); // most recent attempt died
    const seller = getSeller(db, "windy", "stellar:testnet");
    // A blip does not delist: the history is what counts.
    assert.equal(seller?.status, "stale");
  });

  it("never lists a candidate that has not produced a usable challenge", () => {
    const db = seed();
    // Present in candidates.json, present in sellers, present in probe_results —
    // but never verified. A catalog entry is not a listing.
    recordProbe(db, 2 * MIN, false, 404);
    assert.equal(listSellers(db, { network: "stellar:testnet" }).items.length, 0);
    assert.equal(getSeller(db, "windy", "stellar:testnet"), null);
  });

  it("lists a seller as soon as one probe succeeds", () => {
    const db = seed();
    recordProbe(db, 2 * MIN, false, 404);
    recordProbe(db, 1 * MIN, true, 402);
    assert.equal(listSellers(db, { network: "stellar:testnet" }).items.length, 1);
  });
});