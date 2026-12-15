import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";

import { migrate } from "../src/db.ts";
import { beat } from "../src/heartbeat.ts";
import { handleRequest } from "../src/routes.ts";

function freshDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  migrate(db);
  return db;
}

const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

function insertSettlement(
  db: DatabaseSync,
  overrides: Partial<Record<string, string | number | null>> = {},
): void {
  const row = {
    tx_hash: "7a3f0e9d2c4b6a8f1e3d5c7b9a0f2e4d6c8b0a2f4e6d8c0b2a4f6e8d0c2b4a68",
    network: "stellar:testnet",
    ledger: 6_210_000,
    closed_at: "2026-12-12T10:00:00Z",
    facilitator_name: "OpenZeppelin Relayer",
    fee_account: "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    channel_source: "GDTWXUDLKWIS2BI6FKJAVTFL6US4TIP4YP3LYPT7RYT5IGOQ2WKFHAD4",
    amount: "0.0001",
    amount_raw: "1000",
    asset_code: "USDC",
    asset_contract: USDC,
    asset_decimals: 7,
    from_account: "GCUZ6IR7OIDQK2F4KIO334PS5UWVKV24N44A2ZURT5POWWUHAKYNYAX5",
    to_account: "GDHG4HY5Z2NEI3QAB4FDUBX4C4ONNYGVHCEQFUIOSSHHEQMJ5LGEHKRU",
    seller_id: null,
    confidence: "confirmed",
    fee_bump: 1,
    inner_function: "transfer",
    contract_id: USDC,
    signer_matched: 1,
    ingested_at: "2026-12-12T10:05:00Z",
    ...overrides,
  };

  db.prepare(
    `INSERT INTO settlements (
       tx_hash, network, ledger, closed_at, facilitator_name, fee_account,
       channel_source, amount, amount_raw, asset_code, asset_contract,
       asset_decimals, from_account, to_account, seller_id, confidence,
       fee_bump, inner_function, contract_id, signer_matched, ingested_at
     ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    row.tx_hash,
    row.network,
    row.ledger,
    row.closed_at,
    row.facilitator_name,
    row.fee_account,
    row.channel_source,
    row.amount,
    row.amount_raw,
    row.asset_code,
    row.asset_contract,
    row.asset_decimals,
    row.from_account,
    row.to_account,
    row.seller_id,
    row.confidence,
    row.fee_bump,
    row.inner_function,
    row.contract_id,
    row.signer_matched,
    row.ingested_at,
  );
}

describe("routing", () => {
  it("reports the writers' liveness at /health, not just its own", () => {
    const db = freshDb();

    // A fresh index: the API is up, but no writer has ever run.
    const cold = handleRequest(db, "GET", "/health");
    assert.equal(cold.status, 200);
    const coldBody = cold.body as {
      ok: boolean;
      network: string;
      index: { settlements: number; rejected: number; sellers: number };
      workers: Record<string, { running: boolean | null }>;
      workersRunning: boolean;
    };
    assert.equal(coldBody.ok, true);
    assert.deepEqual(coldBody.index, { settlements: 0, rejected: 0, sellers: 0 });
    // "never ran" is distinct from "ran a while ago" — and from "healthy".
    assert.equal(coldBody.workers.supervisor?.running, null);
    assert.equal(coldBody.workers.probe?.running, null);
    assert.equal(coldBody.workers.ingest?.running, null);
    assert.equal(coldBody.workersRunning, false);

    // After the writers beat, the same endpoint says so.
    beat(db, "supervisor");
    beat(db, "probe");
    const warm = handleRequest(db, "GET", "/health").body as typeof coldBody;
    assert.equal(warm.workers.supervisor?.running, true);
    assert.equal(warm.workers.probe?.running, true);
    assert.equal(warm.workers.ingest?.running, null, "ingest has not run yet");
    assert.equal(warm.workersRunning, true);
  });

  it("returns an empty page rather than 404 when the index is empty", () => {
    const db = freshDb();
    for (const path of ["/v1/settlements", "/v1/sellers", "/v1/rejected"]) {
      const res = handleRequest(db, "GET", path);
      assert.equal(res.status, 200, path);
      assert.deepEqual(res.body, { items: [], cursor: null }, path);
    }
    assert.deepEqual(handleRequest(db, "GET", "/v1/categories").body, []);
  });

  it("reports zeroed stats with a real timestamp", () => {
    const res = handleRequest(freshDb(), "GET", "/v1/stats?network=stellar:testnet&window=30d");
    assert.equal(res.status, 200);
    const body = res.body as { settlements: number; rejected: number; asOf: string };
    assert.equal(body.settlements, 0);
    assert.equal(body.rejected, 0);
    assert.ok(!Number.isNaN(Date.parse(body.asOf)));
  });

  it("rejects an unknown network instead of silently defaulting", () => {
    assert.equal(handleRequest(freshDb(), "GET", "/v1/sellers?network=stellar:futurenet").status, 400);
  });

  it("rejects an unknown window", () => {
    assert.equal(handleRequest(freshDb(), "GET", "/v1/stats?window=90d").status, 400);
  });

  it("405s on a write method", () => {
    assert.equal(handleRequest(freshDb(), "POST", "/v1/settlements").status, 405);
  });

  it("404s on an unknown route and on a missing seller", () => {
    assert.equal(handleRequest(freshDb(), "GET", "/v1/nope").status, 404);
    assert.equal(handleRequest(freshDb(), "GET", "/v1/sellers/absent").status, 404);
  });
});

describe("reads back what ingest stored", () => {
  it("returns a stored settlement in the wire shape", () => {
    const db = freshDb();
    insertSettlement(db);

    const res = handleRequest(db, "GET", "/v1/settlements?network=stellar:testnet");
    assert.equal(res.status, 200);

    const page = res.body as { items: Array<Record<string, unknown>>; cursor: string | null };
    assert.equal(page.items.length, 1);
    assert.equal(page.cursor, null);

    const item = page.items[0];
    assert.ok(item);
    assert.equal(item["amount"], "0.0001");
    assert.deepEqual(item["asset"], { code: "USDC", contract: USDC, decimals: 7 });
    assert.deepEqual(item["evidence"], {
      feeBump: true,
      innerFunction: "transfer",
      contractId: USDC,
      signerMatched: true,
    });
    // Unattributed is a legitimate outcome, not an error.
    assert.equal(item["sellerId"], null);
  });

  it("sums volume with integer arithmetic, not floats", () => {
    const db = freshDb();
    insertSettlement(db, { amount_raw: "1000", amount: "0.0001" });
    insertSettlement(db, {
      tx_hash: "0000000000000000000000000000000000000000000000000000000000000002",
      amount_raw: "2000",
      amount: "0.0002",
    });

    const body = handleRequest(db, "GET", "/v1/stats?network=stellar:testnet&window=30d")
      .body as { settlements: number; volumeByAsset: Array<{ amount: string }> };
    assert.equal(body.settlements, 2);
    // 3000 base units at 7 decimals.
    assert.equal(body.volumeByAsset[0]?.amount, "0.0003");
  });

  it("never leaks testnet rows into a mainnet view", () => {
    const db = freshDb();
    insertSettlement(db);
    const res = handleRequest(db, "GET", "/v1/settlements?network=stellar:mainnet");
    assert.deepEqual(res.body, { items: [], cursor: null });
  });

  it("paginates with a keyset cursor and stops cleanly", () => {
    const db = freshDb();
    for (let i = 0; i < 3; i += 1) {
      insertSettlement(db, {
        tx_hash: `${i}`.repeat(64),
        ledger: 6_210_000 + i,
      });
    }

    const first = handleRequest(db, "GET", "/v1/settlements?network=stellar:testnet&limit=2")
      .body as { items: unknown[]; cursor: string | null };
    assert.equal(first.items.length, 2);
    assert.ok(first.cursor);

    const second = handleRequest(
      db,
      "GET",
      `/v1/settlements?network=stellar:testnet&limit=2&cursor=${first.cursor}`,
    ).body as { items: unknown[]; cursor: string | null };
    assert.equal(second.items.length, 1);
    assert.equal(second.cursor, null);
  });
});
