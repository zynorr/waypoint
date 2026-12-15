#!/usr/bin/env node
/**
 * Exports the local index to a TypeScript module the web app can bundle.
 *
 *   node scripts/export-snapshot.mjs
 *
 * A static host cannot run the read API, so a deployed UI has three options: show
 * invented data, show nothing, or ship the real index frozen at build time. This
 * is the third. The output is real chain data with a recordedAt stamp, and the UI
 * labels it as a snapshot rather than pretending to be live.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { collapseByPayout } from "@waypoint/core";

const repoRoot = path.resolve(import.meta.dirname, "..");
const dbPath = path.join(repoRoot, "apps", "api", "waypoint.db");
const outPath = path.join(repoRoot, "apps", "web", "src", "lib", "snapshot-data.ts");

const db = new DatabaseSync(dbPath, { readOnly: true });
const all = (sql, ...params) => db.prepare(sql).all(...params);

const NETWORK = "stellar:testnet";
const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

const usdc = { code: "USDC", contract: USDC, decimals: 7 };

function bigIntToDecimal(value, decimals) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const frac = (value % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

/* ------------------------------------------------------------------ sellers */

const sellerRows = all(
  `SELECT * FROM sellers
    WHERE network = ?
      AND id IN (SELECT seller_id FROM probe_results WHERE ok = 1)
    ORDER BY name ASC`,
  NETWORK,
);

const sellers = sellerRows.map((row) => {
  const price = {
    amount: row.price_amount,
    asset: { code: row.price_code, contract: row.price_contract, decimals: row.price_decimals },
  };
  const lifetime = all(
    `SELECT COUNT(*) AS n, COUNT(DISTINCT from_account) AS payers, MAX(closed_at) AS last_at
       FROM settlements WHERE network = ? AND seller_id = ?`,
    NETWORK,
    row.id,
  )[0];
  const volume = all(
    `SELECT asset_code, asset_contract, asset_decimals, amount_raw
       FROM settlements WHERE network = ? AND seller_id = ?`,
    NETWORK,
    row.id,
  );
  const perAsset = new Map();
  for (const v of volume) {
    const entry =
      perAsset.get(v.asset_code) ??
      { asset: { code: v.asset_code, contract: v.asset_contract, decimals: v.asset_decimals }, base: 0n };
    entry.base += BigInt(v.amount_raw);
    perAsset.set(v.asset_code, entry);
  }
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    endpoint: row.endpoint,
    category: row.category,
    network: row.network,
    price,
    payTo: row.pay_to,
    scheme: "exact",
    x402Version: row.x402_version,
    status: row.status,
    latestProbe: row.last_probe_json ? JSON.parse(row.last_probe_json) : null,
    uptime: row.uptime_json ? JSON.parse(row.uptime_json) : null,
    priceHistory: row.price_history_json ? JSON.parse(row.price_history_json) : [],
    settlements: {
      txCount: lifetime.n,
      volumeByAsset: [...perAsset.values()].map((e) => ({
        asset: e.asset,
        amount: bigIntToDecimal(e.base, e.asset.decimals),
      })),
      uniquePayers: lifetime.payers,
      lastSettlementAt: lifetime.last_at,
    },
    ...(row.docs_url ? { docsUrl: row.docs_url } : {}),
    ...(row.repo_url ? { repoUrl: row.repo_url } : {}),
  };
});

// Same rule as the read API: one payout address is one seller. Applying it here
// (rather than only in the API) is what keeps the deployed snapshot showing the
// same registry a live API would.
const sellersDeduped = collapseByPayout(
  sellers,
  (seller) => seller.payTo,
  (seller) => seller.settlements.txCount,
);

/* -------------------------------------------------------------- settlements */

const settlements = all(
  `SELECT * FROM settlements WHERE network = ? ORDER BY ledger DESC, tx_hash DESC`,
  NETWORK,
).map((row) => ({
  txHash: row.tx_hash,
  network: row.network,
  ledger: row.ledger,
  closedAt: row.closed_at,
  facilitator: { name: row.facilitator_name, feeAccount: row.fee_account },
  channelSource: row.channel_source,
  amount: row.amount,
  asset: { code: row.asset_code, contract: row.asset_contract, decimals: row.asset_decimals },
  from: row.from_account,
  to: row.to_account,
  sellerId: row.seller_id,
  confidence: row.confidence,
  evidence: {
    feeBump: row.fee_bump === 1,
    innerFunction: row.inner_function,
    contractId: row.contract_id,
    signerMatched: row.signer_matched === 1,
  },
}));

/* ----------------------------------------------------------------- rejected */

const rejected = all(
  `SELECT * FROM rejected WHERE network = ? ORDER BY observed_at DESC, tx_hash DESC`,
  NETWORK,
).map((row) => ({
  txHash: row.tx_hash,
  network: row.network,
  observedAt: row.observed_at,
  facilitatorName: row.facilitator_name,
  feeAccount: row.fee_account,
  reason: row.reason,
  detail: row.detail,
}));

/* -------------------------------------------------------------------- stats */

const perAssetTotals = new Map();
for (const s of settlements) {
  const entry = perAssetTotals.get(s.asset.code) ?? { asset: s.asset, base: 0n };
  const [whole, frac = ""] = String(s.amount).split(".");
  entry.base +=
    BigInt(whole) * 10n ** BigInt(s.asset.decimals) +
    BigInt((frac + "0".repeat(s.asset.decimals)).slice(0, s.asset.decimals) || "0");
  perAssetTotals.set(s.asset.code, entry);
}

const stats = {
  network: NETWORK,
  window: "30d",
  settlements: settlements.length,
  volumeByAsset: [...perAssetTotals.values()].map((e) => ({
    asset: e.asset,
    amount: bigIntToDecimal(e.base, e.asset.decimals),
  })),
  uniqueSellers: new Set(settlements.map((s) => s.sellerId).filter(Boolean)).size,
  uniquePayers: new Set(settlements.map((s) => s.from)).size,
  facilitators: [...new Set(settlements.map((s) => s.facilitator.name))],
  rejected: rejected.length,
  asOf: new Date().toISOString(),
};

const recordedAt = new Date().toISOString();

const file = `/**
 * Recorded index snapshot - generated, do not edit.
 *
 * Produced by \`node scripts/export-snapshot.mjs\` from apps/api/waypoint.db.
 * A static host cannot run the read API, so the deployed UI is given real chain
 * data frozen at ${recordedAt}, and labels it as a snapshot in the UI.
 */

import type { NetworkStats, RejectedCandidate, Seller, Settlement } from "./types";

export const SNAPSHOT_RECORDED_AT = ${JSON.stringify(recordedAt)};

export const SNAPSHOT_SELLERS: Seller[] = ${JSON.stringify(sellersDeduped, null, 2)};

export const SNAPSHOT_SETTLEMENTS: Settlement[] = ${JSON.stringify(settlements, null, 2)};

export const SNAPSHOT_REJECTED: RejectedCandidate[] = ${JSON.stringify(rejected, null, 2)};

export const SNAPSHOT_STATS: NetworkStats = ${JSON.stringify(stats, null, 2)};
`;

writeFileSync(outPath, file, "utf8");
console.log(
  `[snapshot] ${sellersDeduped.length} seller(s), ${settlements.length} settlement(s), ` +
    `${rejected.length} rejection(s) -> ${path.relative(repoRoot, outPath)}`,
);
void usdc;

