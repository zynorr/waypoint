import type { DatabaseSync } from "node:sqlite";

import { collapseByPayout, toDecimalString } from "@waypoint/core";
import { deriveStatus } from "./status.ts";
import type {
  Asset,
  Network,
  NetworkStats,
  Paged,
  RejectedCandidate,
  Seller,
  Settlement,
} from "@waypoint/core";

/**
 * Read queries. Every function here maps stored rows onto the exact wire types
 * the web app consumes (`apps/web/src/lib/types.ts`). No row is invented: if the
 * index is empty, these return empty.
 */

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

/* --------------------------------------------------------------- cursors --- */

/**
 * Opaque keyset cursors, base64url-encoded JSON. Keyset rather than offset so a
 * concurrent ingest cannot make a reader see the same row twice or skip one.
 */
function encodeCursor(keys: unknown): string {
  return Buffer.from(JSON.stringify(keys), "utf8").toString("base64url");
}

function decodeCursor<T>(cursor: string | null | undefined): T | null {
  if (!cursor) return null;
  try {
    return JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.trunc(limit)));
}

/* ------------------------------------------------------------ settlements --- */

interface SettlementRow {
  tx_hash: string;
  network: string;
  ledger: number;
  closed_at: string;
  facilitator_name: string;
  fee_account: string;
  channel_source: string;
  amount: string;
  amount_raw: string;
  asset_code: string;
  asset_contract: string;
  asset_decimals: number;
  from_account: string;
  to_account: string;
  seller_id: string | null;
  confidence: string;
  fee_bump: number;
  inner_function: string;
  contract_id: string;
  signer_matched: number;
}

function toSettlement(row: SettlementRow): Settlement {
  const asset: Asset = {
    code: row.asset_code,
    contract: row.asset_contract,
    decimals: row.asset_decimals,
  };
  return {
    txHash: row.tx_hash,
    network: row.network as Network,
    ledger: row.ledger,
    closedAt: row.closed_at,
    facilitator: { name: row.facilitator_name, feeAccount: row.fee_account },
    channelSource: row.channel_source,
    amount: row.amount,
    asset,
    from: row.from_account,
    to: row.to_account,
    sellerId: row.seller_id,
    confidence: row.confidence === "heuristic" ? "heuristic" : "confirmed",
    evidence: {
      feeBump: row.fee_bump === 1,
      innerFunction: "transfer",
      contractId: row.contract_id,
      signerMatched: row.signer_matched === 1,
    },
  };
}

export interface SettlementQuery {
  network: Network;
  sellerId?: string | undefined;
  asset?: string | undefined;
  cursor?: string | null | undefined;
  limit?: number | undefined;
}

export function listSettlements(db: DatabaseSync, query: SettlementQuery): Paged<Settlement> {
  const limit = clampLimit(query.limit);
  const keys = decodeCursor<{ ledger: number; txHash: string }>(query.cursor);

  const where: string[] = ["network = ?"];
  const params: Array<string | number> = [query.network];

  if (query.sellerId) {
    where.push("seller_id = ?");
    params.push(query.sellerId);
  }
  if (query.asset) {
    where.push("asset_code = ?");
    params.push(query.asset);
  }
  if (keys) {
    where.push("(ledger < ? OR (ledger = ? AND tx_hash < ?))");
    params.push(keys.ledger, keys.ledger, keys.txHash);
  }

  // Fetch one extra row to learn whether another page exists, without a cursor
  // that leads to an empty page.
  const rows = db
    .prepare(
      `SELECT * FROM settlements
        WHERE ${where.join(" AND ")}
        ORDER BY ledger DESC, tx_hash DESC
        LIMIT ?`,
    )
    .all(...params, limit + 1) as unknown as SettlementRow[];

  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  const last = page[page.length - 1];

  return {
    items: page.map(toSettlement),
    cursor:
      hasMore && last ? encodeCursor({ ledger: last.ledger, txHash: last.tx_hash }) : null,
  };
}

/* --------------------------------------------------------------- rejected --- */

interface RejectedRow {
  tx_hash: string;
  network: string;
  observed_at: string;
  facilitator_name: string;
  fee_account: string;
  reason: string;
  detail: string;
}

export interface RejectedQuery {
  network: Network;
  cursor?: string | null | undefined;
  limit?: number | undefined;
}

export function listRejected(db: DatabaseSync, query: RejectedQuery): Paged<RejectedCandidate> {
  const limit = clampLimit(query.limit);
  const keys = decodeCursor<{ observedAt: string; txHash: string }>(query.cursor);

  const where: string[] = ["network = ?"];
  const params: Array<string | number> = [query.network];

  if (keys) {
    where.push("(observed_at < ? OR (observed_at = ? AND tx_hash < ?))");
    params.push(keys.observedAt, keys.observedAt, keys.txHash);
  }

  const rows = db
    .prepare(
      `SELECT * FROM rejected
        WHERE ${where.join(" AND ")}
        ORDER BY observed_at DESC, tx_hash DESC
        LIMIT ?`,
    )
    .all(...params, limit + 1) as unknown as RejectedRow[];

  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  const last = page[page.length - 1];

  return {
    items: page.map((row) => ({
      txHash: row.tx_hash,
      network: row.network as Network,
      observedAt: row.observed_at,
      facilitatorName: row.facilitator_name,
      feeAccount: row.fee_account,
      reason: row.reason as RejectedCandidate["reason"],
      detail: row.detail,
    })),
    cursor:
      hasMore && last
        ? encodeCursor({ observedAt: last.observed_at, txHash: last.tx_hash })
        : null,
  };
}

/* ---------------------------------------------------------------- sellers --- */

interface SellerRow {
  id: string;
  network: string;
  name: string;
  description: string;
  endpoint: string;
  category: string;
  status: string;
  price_amount: string;
  price_code: string;
  price_contract: string;
  price_decimals: number;
  pay_to: string;
  x402_version: number;
  last_probe_at: string | null;
  last_probe_json: string | null;
  uptime_json: string | null;
  price_history_json: string | null;
  repo_url: string | null;
  docs_url: string | null;
  is_self: number;
}

interface SellerAggregate {
  txCount: number;
  uniquePayers: number;
  lastSettlementAt: string | null;
  volumeByAsset: Array<{ asset: Asset; amount: string }>;
}

interface SellerStatusInfo {
  status: Seller["status"];
  /** Has this seller ever produced a usable 402 challenge? */
  everOk: boolean;
}

/**
 * Status is a function of *time*, so it is computed when read, not when written.
 *
 * If it were stored at probe time, a worker that stopped would leave the API
 * serving `verified` for a seller that has been dead for days — exactly the lie
 * the landing page promises not to tell. Deriving it here means decay happens
 * whether or not anything is running.
 */
function liveStatuses(db: DatabaseSync, now: number): Map<string, SellerStatusInfo> {
  const rows = db
    .prepare(
      `SELECT seller_id, probed_at, ok, http_status
         FROM probe_results
        ORDER BY probed_at DESC`,
    )
    .all() as unknown as Array<{
    seller_id: string;
    probed_at: string;
    ok: number;
    http_status: number;
  }>;

  const latest = new Map<string, { reached: boolean }>();
  const lastOk = new Map<string, string>();

  for (const row of rows) {
    if (!latest.has(row.seller_id)) {
      latest.set(row.seller_id, { reached: row.http_status !== 0 });
    }
    if (row.ok === 1 && !lastOk.has(row.seller_id)) {
      lastOk.set(row.seller_id, row.probed_at);
    }
  }

  const statuses = new Map<string, SellerStatusInfo>();
  for (const sellerId of latest.keys()) {
    const lastOkAt = lastOk.get(sellerId) ?? null;
    statuses.set(sellerId, {
      status: deriveStatus({
        lastOkAt,
        latestReached: latest.get(sellerId)?.reached ?? false,
        everOk: lastOkAt !== null,
        now,
      }),
      everOk: lastOkAt !== null,
    });
  }

  return statuses;
}

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Settlement aggregates per seller.
 *
 * `uniquePayers` counts distinct `from_account` values. `volumeByAsset` sums the
 * stored base units as integers and converts once, so no float error reaches a
 * displayed total.
 */
function sellerAggregates(db: DatabaseSync, network: Network): Map<string, SellerAggregate> {
  const result = new Map<string, SellerAggregate>();

  const totals = db
    .prepare(
      `SELECT seller_id,
              COUNT(*)                     AS tx_count,
              COUNT(DISTINCT from_account) AS unique_payers,
              MAX(closed_at)               AS last_at
         FROM settlements
        WHERE network = ? AND seller_id IS NOT NULL
        GROUP BY seller_id`,
    )
    .all(network) as unknown as Array<{
    seller_id: string;
    tx_count: number;
    unique_payers: number;
    last_at: string | null;
  }>;

  for (const row of totals) {
    result.set(row.seller_id, {
      txCount: row.tx_count,
      uniquePayers: row.unique_payers,
      lastSettlementAt: row.last_at,
      volumeByAsset: [],
    });
  }

  const volumes = db
    .prepare(
      `SELECT seller_id, asset_code, asset_contract, asset_decimals, amount_raw
         FROM settlements
        WHERE network = ? AND seller_id IS NOT NULL`,
    )
    .all(network) as unknown as Array<{
    seller_id: string;
    asset_code: string;
    asset_contract: string;
    asset_decimals: number;
    amount_raw: string;
  }>;

  const sums = new Map<string, Map<string, { asset: Asset; base: bigint }>>();
  for (const row of volumes) {
    let perAsset = sums.get(row.seller_id);
    if (!perAsset) {
      perAsset = new Map();
      sums.set(row.seller_id, perAsset);
    }
    const base = BigInt(row.amount_raw);
    const existing = perAsset.get(row.asset_code);
    if (existing) {
      existing.base += base;
    } else {
      perAsset.set(row.asset_code, {
        asset: {
          code: row.asset_code,
          contract: row.asset_contract,
          decimals: row.asset_decimals,
        },
        base,
      });
    }
  }

  for (const [sellerId, perAsset] of sums) {
    const entry = result.get(sellerId);
    if (!entry) continue;
    entry.volumeByAsset = [...perAsset.values()].map(({ asset, base }) => ({
      asset,
      amount: toDecimalString(base, asset.decimals),
    }));
  }

  return result;
}

function toSeller(
  row: SellerRow,
  aggregate: SellerAggregate | undefined,
  liveStatus: Seller["status"] | undefined,
): Seller {
  const asset: Asset = {
    code: row.price_code,
    contract: row.price_contract,
    decimals: row.price_decimals,
  };

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    endpoint: row.endpoint,
    category: row.category,
    network: row.network as Network,
    price: { amount: row.price_amount, asset },
    payTo: row.pay_to,
    scheme: "exact",
    x402Version: row.x402_version,
    // Fall back to the stored value only when this seller has no probe history
    // at all (for instance, a row seeded by hand).
    status: liveStatus ?? (row.status as Seller["status"]),
    latestProbe: parseJson<Seller["latestProbe"]>(row.last_probe_json, null),
    uptime: parseJson<Seller["uptime"]>(row.uptime_json, null),
    priceHistory: parseJson<Seller["priceHistory"]>(row.price_history_json, []),
    settlements: {
      txCount: aggregate?.txCount ?? 0,
      volumeByAsset: aggregate?.volumeByAsset ?? [],
      uniquePayers: aggregate?.uniquePayers ?? 0,
      lastSettlementAt: aggregate?.lastSettlementAt ?? null,
    },
    ...(row.repo_url ? { repoUrl: row.repo_url } : {}),
    ...(row.docs_url ? { docsUrl: row.docs_url } : {}),
    ...(row.is_self === 1 ? { isSelf: true } : {}),
  };
}

const STATUS_RANK: Record<string, number> = {
  verified: 0,
  pending: 1,
  stale: 2,
  unreachable: 3,
};

export interface SellerQuery {
  network: Network;
  q?: string | undefined;
  category?: string[] | undefined;
  asset?: string | undefined;
  maxPrice?: string | undefined;
  sort?: string | undefined;
  cursor?: string | null | undefined;
  limit?: number | undefined;
}

/**
 * Escape the characters SQL `LIKE` treats as wildcards, so a search for "50%"
 * looks for a literal percent sign instead of matching everything.
 */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function listSellers(db: DatabaseSync, query: SellerQuery): Paged<Seller> {
  const limit = clampLimit(query.limit);
  const aggregates = sellerAggregates(db, query.network);

  const where: string[] = ["network = ?"];
  const params: Array<string | number> = [query.network];

  if (query.q) {
    where.push(
      "(name LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\' OR endpoint LIKE ? ESCAPE '\\')",
    );
    const like = `%${escapeLike(query.q)}%`;
    params.push(like, like, like, like);
  }
  if (query.category && query.category.length > 0) {
    where.push(`category IN (${query.category.map(() => "?").join(", ")})`);
    params.push(...query.category);
  }
  if (query.asset) {
    where.push("price_code = ?");
    params.push(query.asset);
  }
  if (query.maxPrice) {
    where.push("CAST(price_amount AS REAL) <= CAST(? AS REAL)");
    params.push(query.maxPrice);
  }

  const rows = db
    .prepare(`SELECT * FROM sellers WHERE ${where.join(" AND ")} ORDER BY name ASC`)
    .all(...params) as unknown as SellerRow[];

  const statuses = liveStatuses(db, Date.now());
  // A listing is earned by a successful probe, not by appearing in a catalog.
  // A candidate that never produced a usable 402 challenge stays in
  // probe_results for inspection but is not a seller, so it never reaches the
  // registry — which is what the landing page claims.
  let items = rows
    .filter((row) => statuses.get(row.id)?.everOk === true)
    .map((row) => toSeller(row, aggregates.get(row.id), statuses.get(row.id)?.status));

  // One payout address is one seller. A catalog that listed the same endpoint
  // twice (bare and with an example query string) produced two cards for one
  // seller and inflated the count, so duplicates collapse here — keeping the
  // listing that has actually attracted settlements. See collapseByPayout.
  items = collapseByPayout(
    items,
    (seller) => seller.payTo,
    (seller) => seller.settlements.txCount,
  );


  switch (query.sort) {
    case "price_asc":
      items.sort((a, b) => Number(a.price.amount) - Number(b.price.amount));
      break;
    case "recent_probe":
      items.sort((a, b) =>
        (b.latestProbe?.probedAt ?? "").localeCompare(a.latestProbe?.probedAt ?? ""),
      );
      break;
    case "uptime":
      items.sort((a, b) => (b.uptime?.ratio ?? -1) - (a.uptime?.ratio ?? -1));
      break;
    case "volume":
    default:
      items.sort((a, b) => b.settlements.txCount - a.settlements.txCount);
      break;
  }

  // Unreachable sellers sink regardless of sort, matching the UI's expectation.
  items = items
    .map((seller, index) => ({ seller, index }))
    .sort((a, b) => {
      const rank = (STATUS_RANK[a.seller.status] ?? 9) - (STATUS_RANK[b.seller.status] ?? 9);
      return rank !== 0 ? rank : a.index - b.index;
    })
    .map((entry) => entry.seller);

  // The ordered list changes only when a probe runs, so an offset cursor is
  // honest here even though settlements use keyset cursors.
  const offset = decodeCursor<{ offset: number }>(query.cursor)?.offset ?? 0;
  const page = items.slice(offset, offset + limit);
  const hasMore = items.length > offset + limit;

  return {
    items: page,
    cursor: hasMore ? encodeCursor({ offset: offset + limit }) : null,
  };
}

/**
 * One seller by id.
 *
 * `network` is required rather than optional: seller ids are only unique within
 * a network in principle, and a mainnet seller must not answer a testnet query.
 */
export function getSeller(db: DatabaseSync, id: string, network: Network): Seller | null {
  const row = db
    .prepare("SELECT * FROM sellers WHERE id = ? AND network = ?")
    .get(id, network) as SellerRow | undefined;
  if (row === undefined) return null;

  // Same rule as listSellers: never-verified candidates are not sellers.
  const info = liveStatuses(db, Date.now()).get(row.id);
  if (info?.everOk !== true) return null;

  return toSeller(row, sellerAggregates(db, network).get(row.id), info.status);
}

export function listCategories(db: DatabaseSync, network: Network): string[] {
  const rows = db
    .prepare("SELECT DISTINCT category FROM sellers WHERE network = ? ORDER BY category ASC")
    .all(network) as unknown as Array<{ category: string }>;
  return rows.map((row) => row.category);
}

/* ------------------------------------------------------------------ stats --- */

const WINDOW_MS: Record<NetworkStats["window"], number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

export function getStats(
  db: DatabaseSync,
  network: Network,
  window: NetworkStats["window"],
): NetworkStats {
  const asOf = new Date();
  const cutoff = new Date(asOf.getTime() - WINDOW_MS[window]).toISOString();

  const totals = db
    .prepare(
      `SELECT COUNT(*)                     AS settlements,
              COUNT(DISTINCT from_account) AS unique_payers,
              COUNT(DISTINCT seller_id)    AS unique_sellers
         FROM settlements
        WHERE network = ? AND closed_at >= ?`,
    )
    .get(network, cutoff) as unknown as {
    settlements: number;
    unique_payers: number;
    unique_sellers: number;
  };

  const facilitators = db
    .prepare(
      `SELECT DISTINCT facilitator_name
         FROM settlements
        WHERE network = ? AND closed_at >= ?`,
    )
    .all(network, cutoff) as unknown as Array<{ facilitator_name: string }>;

  const rejected = db
    .prepare(`SELECT COUNT(*) AS n FROM rejected WHERE network = ? AND observed_at >= ?`)
    .get(network, cutoff) as unknown as { n: number };

  const volumes = db
    .prepare(
      `SELECT asset_code, asset_contract, asset_decimals, amount_raw
         FROM settlements
        WHERE network = ? AND closed_at >= ?`,
    )
    .all(network, cutoff) as unknown as Array<{
    asset_code: string;
    asset_contract: string;
    asset_decimals: number;
    amount_raw: string;
  }>;

  const perAsset = new Map<string, { asset: Asset; base: bigint }>();
  for (const row of volumes) {
    const base = BigInt(row.amount_raw);
    const existing = perAsset.get(row.asset_code);
    if (existing) {
      existing.base += base;
    } else {
      perAsset.set(row.asset_code, {
        asset: {
          code: row.asset_code,
          contract: row.asset_contract,
          decimals: row.asset_decimals,
        },
        base,
      });
    }
  }

  return {
    network,
    window,
    // `uniqueSellers` means sellers with at least one attributed settlement in
    // the window — not how many are listed. The UI falls back to it only when
    // the registry is empty.
    settlements: totals.settlements,
    volumeByAsset: [...perAsset.values()].map(({ asset, base }) => ({
      asset,
      amount: toDecimalString(base, asset.decimals),
    })),
    uniqueSellers: totals.unique_sellers,
    uniquePayers: totals.unique_payers,
    facilitators: facilitators.map((row) => row.facilitator_name),
    rejected: rejected.n,
    asOf: asOf.toISOString(),
  };
}
