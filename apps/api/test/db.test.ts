import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";

import { migrate } from "../src/db.ts";

/**
 * The rejected count is a number this project asks to be trusted, so the table
 * must not be able to inflate. It originally keyed on (network, tx_hash, reason),
 * which would store the same transaction twice if its verdict ever changed.
 */

const NETWORK = "stellar:testnet";

function insertRejectedRaw(
  db: DatabaseSync,
  hash: string,
  reason: string,
  ingestedAt: string,
): void {
  // Plain INSERT: used against the *legacy* table, whose key is
  // (network, tx_hash, reason) and so cannot accept an ON CONFLICT target of
  // (network, tx_hash).
  db.prepare(
    `INSERT INTO rejected
       (network, tx_hash, observed_at, facilitator_name, fee_account, reason, detail, ingested_at)
     VALUES (?,?,?,?,?,?,?,?)`,
  ).run(NETWORK, hash, ingestedAt, "OpenZeppelin Relayer", "GFEE", reason, "detail", ingestedAt);
}

function insertRejected(db: DatabaseSync, hash: string, reason: string, ingestedAt: string): void {
  // Mirrors the ingest statement against the current schema: newest verdict wins.
  db.prepare(
    `INSERT INTO rejected
       (network, tx_hash, observed_at, facilitator_name, fee_account, reason, detail, ingested_at)
     VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(network, tx_hash) DO UPDATE SET
       reason=excluded.reason,
       ingested_at=excluded.ingested_at`,
  ).run(NETWORK, hash, ingestedAt, "OpenZeppelin Relayer", "GFEE", reason, "detail", ingestedAt);
}

function count(db: DatabaseSync): number {
  return (db.prepare("SELECT COUNT(*) AS n FROM rejected").get() as { n: number }).n;
}

describe("rejected table", () => {
  it("keeps one row per transaction when the same hash is rejected twice", () => {
    const db = new DatabaseSync(":memory:");
    migrate(db);

    insertRejected(db, "h1", "inner_op_not_transfer", "2026-12-15T10:00:00Z");
    insertRejected(db, "h1", "not_sep41_contract", "2026-12-15T10:05:00Z");

    assert.equal(count(db), 1);
    const row = db.prepare("SELECT reason FROM rejected WHERE tx_hash = ?").get("h1") as {
      reason: string;
    };
    // The later observation wins: it describes the current predicate.
    assert.equal(row.reason, "not_sep41_contract");
    db.close();
  });

  it("rebuilds a legacy table keyed with reason, keeping the newest verdict", () => {
    const db = new DatabaseSync(":memory:");
    // The pre-migration shape, exactly as it shipped.
    db.exec(`
      CREATE TABLE rejected (
        network          TEXT NOT NULL,
        tx_hash          TEXT NOT NULL,
        observed_at      TEXT NOT NULL,
        facilitator_name TEXT NOT NULL,
        fee_account      TEXT NOT NULL,
        reason           TEXT NOT NULL,
        detail           TEXT NOT NULL,
        ingested_at      TEXT NOT NULL,
        PRIMARY KEY (network, tx_hash, reason)
      );
    `);
    insertRejectedRaw(db, "h2", "inner_op_not_transfer", "2026-12-15T09:00:00Z");
    insertRejectedRaw(db, "h2", "not_sep41_contract", "2026-12-15T09:30:00Z");
    assert.equal(count(db), 2, "the old key really did allow both");

    migrate(db);

    assert.equal(count(db), 1, "the rebuild collapses the duplicate");
    const row = db.prepare("SELECT reason FROM rejected WHERE tx_hash = ?").get("h2") as {
      reason: string;
    };
    assert.equal(row.reason, "not_sep41_contract");
    db.close();
  });
});
