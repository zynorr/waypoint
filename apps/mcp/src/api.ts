import type { Paged, Seller, Settlement } from "@waypoint/core";

/**
 * Thin client over the Waypoint API, plus the three tool behaviours.
 *
 * The tool logic lives here as plain functions so it can be tested against a
 * local HTTP server without standing up an MCP client. `src/index.ts` only wires
 * these to the protocol.
 */

export interface ApiClient {
  get<T>(path: string, query?: Record<string, string | undefined>): Promise<T>;
}

export function createApiClient(baseUrl: string): ApiClient {
  const root = baseUrl.replace(/\/+$/, "");
  return {
    async get<T>(path: string, query: Record<string, string | undefined> = {}): Promise<T> {
      const url = new URL(`${root}${path}`);
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== "") url.searchParams.set(key, value);
      }
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(
          `Waypoint API ${res.status} for ${url.pathname}${body ? `: ${body.slice(0, 200)}` : ""}`,
        );
      }
      return (await res.json()) as T;
    },
  };
}

/* ------------------------------------------------------------------ tools */

export interface ListSellersArgs {
  network?: "stellar:testnet" | "stellar:mainnet" | undefined;
  sort?: "volume" | "price_asc" | "recent_probe" | "uptime" | undefined;
  limit?: number | undefined;
}

export interface SearchSellersArgs {
  query?: string | undefined;
  category?: string | undefined;
  asset?: string | undefined;
  maxPrice?: string | undefined;
  network?: "stellar:testnet" | "stellar:mainnet" | undefined;
  limit?: number | undefined;
}

export interface GetSellerTrustArgs {
  id: string;
}

function summarise(seller: Seller): Record<string, unknown> {
  return {
    id: seller.id,
    name: seller.name,
    category: seller.category,
    network: seller.network,
    endpoint: seller.endpoint,
    price: `${seller.price.amount} ${seller.price.asset.code}`,
    status: seller.status,
    uptime: seller.uptime
      ? `${(seller.uptime.ratio * 100).toFixed(1)}% over ${seller.uptime.window}`
      : null,
    lastProbeAt: seller.latestProbe?.probedAt ?? null,
    settlements: seller.settlements.txCount,
    uniquePayers: seller.settlements.uniquePayers,
  };
}

export async function listSellers(api: ApiClient, args: ListSellersArgs): Promise<string> {
  const page = await api.get<Paged<Seller>>("/v1/sellers", {
    network: args.network ?? "stellar:testnet",
    sort: args.sort ?? "volume",
    limit: args.limit === undefined ? undefined : String(args.limit),
  });

  return JSON.stringify(
    {
      count: page.items.length,
      sellers: page.items.map(summarise),
      nextCursor: page.cursor,
      ...(page.items.length === 0
        ? {
            note:
              "No sellers are listed on this network. Waypoint only lists an endpoint after " +
              "probing it and receiving a valid HTTP 402 x402 challenge; nothing has passed that check.",
          }
        : {}),
    },
    null,
    2,
  );
}

export async function searchSellers(api: ApiClient, args: SearchSellersArgs): Promise<string> {
  const page = await api.get<Paged<Seller>>("/v1/sellers", {
    network: args.network ?? "stellar:testnet",
    q: args.query,
    category: args.category,
    asset: args.asset,
    maxPrice: args.maxPrice,
    sort: "volume",
    limit: args.limit === undefined ? undefined : String(args.limit),
  });

  return JSON.stringify(
    {
      criteria: {
        query: args.query ?? null,
        category: args.category ?? null,
        asset: args.asset ?? null,
        maxPrice: args.maxPrice ?? null,
        network: args.network ?? "stellar:testnet",
      },
      matches: page.items.map(summarise),
      ...(page.items.length === 0
        ? { note: "No listed seller matches these criteria on this network." }
        : {}),
    },
    null,
    2,
  );
}

/**
 * Trust is stated as evidence, not a score. An agent about to spend money needs
 * to know what was observed and when — not a number someone invented.
 */
export async function getSellerTrust(
  api: ApiClient,
  args: GetSellerTrustArgs,
): Promise<string> {
  const seller = await api.get<Seller>(`/v1/sellers/${encodeURIComponent(args.id)}`);

  const settlements = await api
    .get<Paged<Settlement>>("/v1/settlements", {
      network: seller.network,
      sellerId: seller.id,
      limit: "5",
    })
    .catch(() => null);

  const observations: string[] = [];

  if (seller.status === "verified" && seller.latestProbe) {
    observations.push(
      `Answered a real HTTP ${seller.latestProbe.httpStatus} challenge in ${seller.latestProbe.latencyMs}ms at ${seller.latestProbe.probedAt}.`,
    );
  } else if (seller.status === "stale") {
    observations.push(
      "Has not answered a probe recently. It stays listed while the data is still useful.",
    );
  } else if (seller.status === "unreachable") {
    observations.push(
      `Could not be reached: ${seller.latestProbe?.error ?? "no successful probe on record"}.`,
    );
  } else {
    observations.push("Not verified: it answered, but the challenge was not usable.");
  }

  if (seller.uptime) {
    observations.push(
      `Probe uptime ${(seller.uptime.ratio * 100).toFixed(1)}% across ${seller.uptime.probes} probes over ${seller.uptime.window}.`,
    );
  } else {
    observations.push("No probe history yet.");
  }

  if (seller.settlements.txCount === 0) {
    observations.push(
      "No attributed settlements. That is normal for a new seller, and also what an unpaying one looks like.",
    );
  } else {
    observations.push(
      `${seller.settlements.txCount} attributed settlement(s) from ${seller.settlements.uniquePayers} unique payer(s).`,
    );
  }

  return JSON.stringify(
    {
      id: seller.id,
      name: seller.name,
      network: seller.network,
      endpoint: seller.endpoint,
      status: seller.status,
      price: `${seller.price.amount} ${seller.price.asset.code}`,
      payTo: seller.payTo,
      observations,
      latestSettlements:
        settlements?.items.map((tx) => ({
          txHash: tx.txHash,
          amount: `${tx.amount} ${tx.asset.code}`,
          closedAt: tx.closedAt,
          confidence: tx.confidence,
        })) ?? [],
      caveat:
        "Attribution depends on a facilitator publishing its signers. Absence of settlements is not proof that no payments occurred.",
    },
    null,
    2,
  );
}
