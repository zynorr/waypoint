import type { DatabaseSync } from "node:sqlite";

import type { Network, NetworkStats } from "@waypoint/core";

import {
  getSeller,
  getStats,
  listCategories,
  listRejected,
  listSellers,
  listSettlements,
} from "./repo.ts";
import { readWorkers } from "./heartbeat.ts";

/**
 * HTTP surface. Deliberately a hand-rolled dispatcher over `node:http`: the API
 * has six read routes and no middleware needs, so a framework would be weight
 * without benefit. Adding one would also break the "clone and run" promise.
 */

export interface ApiResponse {
  status: number;
  body: unknown;
}

const NETWORKS: readonly Network[] = ["stellar:testnet", "stellar:mainnet"];
const WINDOWS: readonly NetworkStats["window"][] = ["24h", "7d", "30d"];

function badRequest(message: string): ApiResponse {
  return { status: 400, body: { error: "bad_request", message } };
}

function parseNetwork(raw: string | null): Network | null {
  if (raw === null || raw === "") return "stellar:testnet";
  return NETWORKS.includes(raw as Network) ? (raw as Network) : null;
}

function parseWindow(raw: string | null): NetworkStats["window"] | null {
  if (raw === null || raw === "") return "30d";
  return WINDOWS.includes(raw as NetworkStats["window"])
    ? (raw as NetworkStats["window"])
    : null;
}

/** `category` may repeat, or arrive comma-joined as the web client sends it. */
function parseList(values: string[]): string[] | undefined {
  const out = values.flatMap((value) => value.split(",")).map((v) => v.trim()).filter(Boolean);
  return out.length > 0 ? out : undefined;
}

export function handleRequest(
  db: DatabaseSync,
  method: string,
  rawUrl: string,
): ApiResponse {
  const url = new URL(rawUrl, "http://localhost");
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (method === "GET" && path === "/health") {
    // `ok` means the read path answers. Whether the *writers* are alive is a
    // separate question, and a more useful one: an API serving a frozen index is
    // healthy-looking and useless. Reported rather than collapsed into `ok`.
    const net = parseNetwork(url.searchParams.get("network")) ?? "stellar:testnet";
    const row = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM settlements WHERE network = ?) AS settlements,
                (SELECT COUNT(*) FROM rejected    WHERE network = ?) AS rejected,
                -- The same rule the registry uses: a seller is listed only after a
                -- successful probe, and one payout address is one seller. Counting
                -- seller rows here would report every candidate that was probed,
                -- including the ones that never answered 402.
                (SELECT COUNT(DISTINCT pay_to) FROM sellers
                  WHERE network = ?
                    AND id IN (SELECT seller_id FROM probe_results WHERE ok = 1)) AS sellers`,
      )
      .get(net, net, net) as
      | { settlements: number; rejected: number; sellers: number }
      | undefined;

    // Built explicitly rather than returned from the driver: node:sqlite rows have
    // a null prototype, which is a trap for anything comparing them by shape.
    const index = {
      settlements: row?.settlements ?? 0,
      rejected: row?.rejected ?? 0,
      sellers: row?.sellers ?? 0,
    };

    return {
      status: 200,
      body: {
        ok: true,
        network: net,
        index,
        ...readWorkers(db, Date.now(), { supervisor: 30, probe: 300, ingest: 900 }),
      },
    };
  }

  if (method !== "GET") {
    return { status: 405, body: { error: "method_not_allowed", message: `${method} not supported` } };
  }

  const network = parseNetwork(url.searchParams.get("network"));
  if (network === null) {
    return badRequest(
      `network must be one of ${NETWORKS.join(", ")}; got ${String(url.searchParams.get("network"))}`,
    );
  }

  /* -------------------------------------------------------------- sellers -- */
  if (path === "/v1/sellers") {
    // `maxPrice` is compared numerically in SQL; a non-numeric value would be
    // cast to 0 and silently return an empty registry. Reject it instead.
    const maxPrice = url.searchParams.get("maxPrice");
    if (maxPrice !== null) {
      const parsed = Number(maxPrice);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return badRequest(`maxPrice must be a non-negative number; got "${maxPrice}"`);
      }
    }

    return {
      status: 200,
      body: listSellers(db, {
        network,
        q: url.searchParams.get("q") ?? undefined,
        category: parseList(url.searchParams.getAll("category")),
        asset: url.searchParams.get("asset") ?? undefined,
        maxPrice: maxPrice ?? undefined,
        sort: url.searchParams.get("sort") ?? undefined,
        cursor: url.searchParams.get("cursor"),
        limit: url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : undefined,
      }),
    };
  }

  const sellerMatch = /^\/v1\/sellers\/(.+)$/.exec(path);
  if (sellerMatch) {
    const id = decodeURIComponent(sellerMatch[1] ?? "");
    const seller = getSeller(db, id, network);
    if (!seller) {
      return {
        status: 404,
        body: { error: "not_found", message: `no seller "${id}" on ${network}` },
      };
    }
    return { status: 200, body: seller };
  }

  /* ---------------------------------------------------------- settlements -- */
  if (path === "/v1/settlements") {
    return {
      status: 200,
      body: listSettlements(db, {
        network,
        sellerId: url.searchParams.get("sellerId") ?? undefined,
        asset: url.searchParams.get("asset") ?? undefined,
        cursor: url.searchParams.get("cursor"),
        limit: url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : undefined,
      }),
    };
  }

  /* ------------------------------------------------------------- rejected -- */
  if (path === "/v1/rejected") {
    return {
      status: 200,
      body: listRejected(db, {
        network,
        cursor: url.searchParams.get("cursor"),
        limit: url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : undefined,
      }),
    };
  }

  /* ---------------------------------------------------------------- stats -- */
  if (path === "/v1/stats") {
    const window = parseWindow(url.searchParams.get("window"));
    if (window === null) {
      return badRequest(`window must be one of ${WINDOWS.join(", ")}`);
    }
    return { status: 200, body: getStats(db, network, window) };
  }

  /* ----------------------------------------------------------- categories -- */
  if (path === "/v1/categories") {
    return { status: 200, body: listCategories(db, network) };
  }

  return { status: 404, body: { error: "not_found", message: `no route for GET ${path}` } };
}
