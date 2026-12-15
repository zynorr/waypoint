import {
  getMockStats,
  MOCK_REJECTED,
  MOCK_SELLERS,
  MOCK_SETTLEMENTS,
} from "./mock-data";
import {
  SNAPSHOT_RECORDED_AT,
  SNAPSHOT_REJECTED,
  SNAPSHOT_SELLERS,
  SNAPSHOT_SETTLEMENTS,
  SNAPSHOT_STATS,
} from "./snapshot-data";
import type {
  DevStateOverride,
  GetStatsParams,
  ListRejectedParams,
  ListSellersParams,
  ListSettlementsParams,
  Network,
  NetworkStats,
  Paged,
  RejectedCandidate,
  Seller,
  Settlement,
} from "./types";

function getEnvVar(key: string): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return env?.[key] ?? "";
}

export function getApiBaseUrl(): string {
  return getEnvVar("VITE_API_URL").replace(/\/+$/, "");
}

export function getStateOverride(): DevStateOverride | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const state = params.get("state");
  if (
    state === "populated" ||
    state === "loading" ||
    state === "empty" ||
    state === "error" ||
    state === "stale" ||
    state === "unreachable" ||
    state === "partial"
  ) {
    return state;
  }
  return null;
}

export type DataSource = "api" | "snapshot" | "mock";

/**
 * Three data sources, in order of preference.
 *
 *  - `api`      a running read API (VITE_API_URL set, or `?mock=0`)
 *  - `mock`     invented sample records, for exercising UI states (`?mock=1`)
 *  - `snapshot` the real index, recorded at build time
 *
 * A static host cannot run the API, so a deployed build lands on `snapshot` — real
 * chain data, frozen, and labelled as such in the banner. Mock is opt-in
 * precisely because it is not real.
 */
export function getDataSource(): DataSource {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mock") === "0") return "api";
    if (params.get("mock") === "1") return "mock";
  }
  const flag = getEnvVar("VITE_USE_MOCK");
  if (flag === "0") return "api";
  if (flag === "1") return "mock";
  return getApiBaseUrl() === "" ? "snapshot" : "api";
}

/** True whenever data is not coming from a live API. Drives the banner. */
export function isMockModeEnabled(): boolean {
  return getDataSource() !== "api";
}

function localSellers(): Seller[] {
  return getDataSource() === "mock" ? MOCK_SELLERS : SNAPSHOT_SELLERS;
}

function localSettlements(): Settlement[] {
  return getDataSource() === "mock" ? MOCK_SETTLEMENTS : SNAPSHOT_SETTLEMENTS;
}

function localRejected(): RejectedCandidate[] {
  return getDataSource() === "mock" ? MOCK_REJECTED : SNAPSHOT_REJECTED;
}

function localStats(network: Network, win: NetworkStats["window"]): NetworkStats {
  return getDataSource() === "mock" ? getMockStats(network, win) : SNAPSHOT_STATS;
}

/**
 * Public key of Waypoint's own buyer loop.
 *
 * When set, settlements paid from this address are marked in the ledger. That
 * is not decoration: it lets a reviewer see, in the product itself, that this
 * repo really paid a seller â€” rather than trusting a sentence in the README.
 * Absent configuration simply means no rows are marked.
 */
const DEFAULT_OUR_PAYER = "GAH5F3I565PTXBAZXMBNUWXWAGGPLXPPL3NPI2XP3FN25P6AUF3D462S";

export function getOurPayer(): string {
  // The default is this repository's buyer (apps/buyer). It is public data: it
  // appears in the README's Evidence section, and on chain in the settlement it
  // made. Baking it in means a deployment shows the badge with no configuration.
  // VITE_WAYPOINT_PAYER still overrides it, for a different payer.
  const configured = getEnvVar("VITE_WAYPOINT_PAYER").trim();
  return configured === "" ? DEFAULT_OUR_PAYER : configured;
}

async function fetchJson<T>(path: string, query?: Record<string, string | undefined>): Promise<T> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error("Waypoint API URL is not configured (VITE_API_URL).");
  }
  const url = new URL(`${baseUrl}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== "") {
        url.searchParams.set(k, v);
      }
    }
  }
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`API returned ${res.status}`);
  }
  return (await res.json()) as T;
}

function applyStateOverride<T>(
  state: DevStateOverride | null,
  emptyValue: T,
  realFn: () => T
): Promise<T> {
  if (state === "loading") {
    return new Promise(() => {
      // Intentionally unresolved for ?state=loading inspection
    });
  }
  if (state === "error") {
    return Promise.reject(new Error("Simulated indexer unreachable error (?state=error)"));
  }
  if (state === "empty") {
    return Promise.resolve(emptyValue);
  }
  return Promise.resolve(realFn());
}

const STATUS_ORDER: Record<Seller["status"], number> = {
  verified: 0,
  pending: 1,
  stale: 2,
  unreachable: 3,
};

export async function listSellers(params: ListSellersParams = {}): Promise<Paged<Seller>> {
  const state = getStateOverride();
  if (getDataSource() === "api") {
    return fetchJson<Paged<Seller>>("/v1/sellers", {
      q: params.q,
      category: params.category?.join(","),
      network: params.network,
      asset: params.asset,
      maxPrice: params.maxPrice,
      sort: params.sort,
      cursor: params.cursor ?? undefined,
    });
  }

  return applyStateOverride(
    state,
    { items: [], cursor: null },
    () => {
      let items = [...localSellers()];
      if (params.network) {
        items = items.filter((s) => s.network === params.network);
      }
      if (params.q) {
        const needle = params.q.trim().toLowerCase();
        items = items.filter(
          (s) =>
            s.name.toLowerCase().includes(needle) ||
            s.description.toLowerCase().includes(needle) ||
            s.category.toLowerCase().includes(needle) ||
            s.endpoint.toLowerCase().includes(needle)
        );
      }
      if (params.category && params.category.length > 0) {
        const set = new Set(params.category.map((c) => c.toLowerCase()));
        items = items.filter((s) => set.has(s.category.toLowerCase()));
      }
      if (params.asset) {
        items = items.filter((s) => s.price.asset.code === params.asset);
      }
      if (params.maxPrice) {
        const cap = Number(params.maxPrice);
        if (Number.isFinite(cap)) {
          items = items.filter((s) => Number(s.price.amount) <= cap);
        }
      }

      if (state === "partial") {
        items = items.map((s) => ({
          ...s,
          uptime: null,
          latestProbe: null,
          settlements: { ...s.settlements, lastSettlementAt: null },
        }));
      }

      items.sort((a, b) => {
        // Always sort unreachable sellers to the end of the registry (Â§7)
        const aUnreach = a.status === "unreachable" ? 1 : 0;
        const bUnreach = b.status === "unreachable" ? 1 : 0;
        if (aUnreach !== bUnreach) return aUnreach - bUnreach;

        switch (params.sort) {
          case "price_asc":
            return Number(a.price.amount) - Number(b.price.amount);
          case "recent_probe": {
            const ta = a.latestProbe ? Date.parse(a.latestProbe.probedAt) : 0;
            const tb = b.latestProbe ? Date.parse(b.latestProbe.probedAt) : 0;
            return tb - ta;
          }
          case "uptime":
            return (b.uptime?.ratio ?? -1) - (a.uptime?.ratio ?? -1);
          case "volume":
          default: {
            const diff = b.settlements.txCount - a.settlements.txCount;
            if (diff !== 0) return diff;
            return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
          }
        }
      });

      return { items, cursor: null };
    }
  );
}

export async function getSeller(id: string): Promise<Seller> {
  const state = getStateOverride();
  if (getDataSource() === "api") {
    return fetchJson<Seller>(`/v1/sellers/${encodeURIComponent(id)}`);
  }

  return applyStateOverride(
    state,
    null as unknown as Seller,
    () => {
      const found = localSellers().find((s) => s.id === id);
      if (!found) {
        throw new Error(`Seller "${id}" not found`);
      }
      if (state === "stale") {
        return { ...found, status: "stale" as const };
      }
      if (state === "unreachable") {
        return { ...found, status: "unreachable" as const };
      }
      if (state === "partial") {
        return {
          ...found,
          uptime: null,
          latestProbe: null,
          priceHistory: [],
          settlements: {
            txCount: 0,
            volumeByAsset: [],
            uniquePayers: 0,
            lastSettlementAt: null,
          },
        };
      }
      return found;
    }
  ).then((res) => {
    if (!res) {
      throw new Error("Seller not found");
    }
    return res;
  });
}

export async function listSettlements(
  params: ListSettlementsParams = {}
): Promise<Paged<Settlement>> {
  const state = getStateOverride();
  if (getDataSource() === "api") {
    return fetchJson<Paged<Settlement>>("/v1/settlements", {
      network: params.network,
      sellerId: params.sellerId,
      asset: params.asset,
      cursor: params.cursor ?? undefined,
    });
  }

  return applyStateOverride(
    state,
    { items: [], cursor: null },
    () => {
      let items = [...localSettlements()];
      if (params.network) {
        items = items.filter((tx) => tx.network === params.network);
      }
      if (params.sellerId) {
        items = items.filter((tx) => tx.sellerId === params.sellerId);
      }
      if (params.asset) {
        items = items.filter((tx) => tx.asset.code === params.asset);
      }
      return { items, cursor: null };
    }
  );
}

export async function listRejected(
  params: ListRejectedParams = {}
): Promise<Paged<RejectedCandidate>> {
  const state = getStateOverride();
  if (getDataSource() === "api") {
    return fetchJson<Paged<RejectedCandidate>>("/v1/rejected", {
      network: params.network,
      cursor: params.cursor ?? undefined,
    });
  }

  return applyStateOverride(
    state,
    { items: [], cursor: null },
    () => {
      let items = [...localRejected()];
      if (params.network) {
        items = items.filter((r) => r.network === params.network);
      }
      return { items, cursor: null };
    }
  );
}

export async function getStats(params: GetStatsParams = {}): Promise<NetworkStats> {
  const network: Network = params.network ?? "stellar:testnet";
  const window = params.window ?? "30d";
  const state = getStateOverride();

  if (getDataSource() === "api") {
    return fetchJson<NetworkStats>("/v1/stats", { network, window });
  }

  return applyStateOverride(
    state,
    {
      network,
      window,
      settlements: 0,
      volumeByAsset: [],
      uniqueSellers: 0,
      uniquePayers: 0,
      facilitators: [],
      rejected: 0,
      asOf: new Date().toISOString(),
      _mock: true,
    },
    () => localStats(network, window)
  );
}

export async function listCategories(): Promise<string[]> {
  const state = getStateOverride();
  if (getDataSource() === "api") {
    return fetchJson<string[]>("/v1/categories");
  }

  return applyStateOverride(state, [], () => {
    const categories = new Set<string>();
    for (const s of localSellers()) {
      categories.add(s.category);
    }
    return Array.from(categories).sort();
  });
}
