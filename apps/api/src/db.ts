import { DatabaseSync } from "node:sqlite";

/**
 * Storage for the Waypoint index.
 *
 * The API is a *reader*. Only `scripts/ingest.ts` writes. Keeping that split
 * means the serving path can never invent a row — every settlement here was put
 * there by the attribution predicate in `@waypoint/core`.
 *
 * SQLite ships with Node (`node:sqlite`), so this adds no dependency.
 */

export const SCHEMA_VERSION = 1;

export function openDatabase(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  // WAL lets a running server read while an ingest writes.
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA busy_timeout = 5000");
  return db;
}

export function migrate(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settlements (
      tx_hash          TEXT    NOT NULL,
      network          TEXT    NOT NULL,
      ledger           INTEGER NOT NULL,
      closed_at        TEXT    NOT NULL,
      facilitator_name TEXT    NOT NULL,
      fee_account      TEXT    NOT NULL,
      channel_source   TEXT    NOT NULL,
      amount           TEXT    NOT NULL,  -- human units, as rendered
      amount_raw       TEXT    NOT NULL,  -- base units, for exact sums
      asset_code       TEXT    NOT NULL,
      asset_contract   TEXT    NOT NULL,
      asset_decimals   INTEGER NOT NULL,
      from_account     TEXT    NOT NULL,
      to_account       TEXT    NOT NULL,
      seller_id        TEXT,
      confidence       TEXT    NOT NULL,
      fee_bump         INTEGER NOT NULL,
      inner_function   TEXT    NOT NULL,
      contract_id      TEXT    NOT NULL,
      signer_matched   INTEGER NOT NULL,
      ingested_at      TEXT    NOT NULL,
      PRIMARY KEY (network, tx_hash)
    );

    CREATE INDEX IF NOT EXISTS idx_settlements_ledger
      ON settlements (network, ledger DESC, tx_hash DESC);
    CREATE INDEX IF NOT EXISTS idx_settlements_seller
      ON settlements (network, seller_id, ledger DESC);
    CREATE INDEX IF NOT EXISTS idx_settlements_payer
      ON settlements (network, from_account);

    CREATE TABLE IF NOT EXISTS rejected (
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

    CREATE INDEX IF NOT EXISTS idx_rejected_observed
      ON rejected (network, observed_at DESC, tx_hash DESC);

    -- Sellers are written by the probe worker, not by ingest. The table exists
    -- now so the read path has one shape whether or not anything is listed.
    CREATE TABLE IF NOT EXISTS sellers (
      id             TEXT    NOT NULL PRIMARY KEY,
      network        TEXT    NOT NULL,
      name           TEXT    NOT NULL,
      description    TEXT    NOT NULL,
      endpoint       TEXT    NOT NULL,
      category       TEXT    NOT NULL,
      status         TEXT    NOT NULL,
      price_amount   TEXT    NOT NULL,
      price_code     TEXT    NOT NULL,
      price_contract TEXT    NOT NULL,
      price_decimals INTEGER NOT NULL,
      pay_to         TEXT    NOT NULL,
      x402_version   INTEGER NOT NULL,
      last_probe_at  TEXT,
      last_probe_json TEXT,
      uptime_json    TEXT,
      price_history_json TEXT,
      repo_url       TEXT,
      docs_url       TEXT,
      is_self        INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_sellers_network ON sellers (network, name);

    -- Every probe attempt, so uptime is computed from observations rather than
    -- asserted. A seller's status is derived from these rows, never stored as a
    -- number someone typed.
    CREATE TABLE IF NOT EXISTS probe_results (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id   TEXT    NOT NULL,
      probed_at   TEXT    NOT NULL,
      ok          INTEGER NOT NULL,  -- 1 = answered 402 with usable terms
      http_status INTEGER NOT NULL,
      latency_ms  INTEGER NOT NULL,
      error       TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_probe_results_seller
      ON probe_results (seller_id, probed_at DESC);

    -- Where each ingest run stopped, so the next one resumes instead of
    -- re-scanning the whole retention window.
    CREATE TABLE IF NOT EXISTS ingest_state (
      network     TEXT NOT NULL PRIMARY KEY,
      cursor      TEXT,
      last_ledger INTEGER,
      updated_at  TEXT NOT NULL
    );

    -- Liveness of the writer processes, published rather than assumed.
    --
    -- A read API that serves but whose workers have stopped is a frozen index
    -- wearing a healthy face. Writing a heartbeat on every probe pass, ingest run
    -- and supervisor tick makes "are the writers running?" a question the health
    -- endpoint can answer, instead of a log hunt.
    CREATE TABLE IF NOT EXISTS runtime_heartbeat (
      name    TEXT NOT NULL PRIMARY KEY,  -- supervisor | probe | ingest
      beat_at TEXT NOT NULL
    );
  `);
}

export function schemaVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as { user_version?: number } | undefined;
  return row?.user_version ?? 0;
}

export function setSchemaVersion(db: DatabaseSync): void {
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}
