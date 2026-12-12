import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, it } from "node:test";

import { createApiClient, getSellerTrust, listSellers, searchSellers } from "../src/api.ts";

/**
 * The tool functions are exercised over real HTTP against a stub, so their
 * behaviour is verified without an MCP client or a live index.
 */

interface Route {
  status: number;
  body: unknown;
}

async function withApi(
  routes: Record<string, Route>,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const route = routes[url.pathname] ?? { status: 404, body: { error: "not_found" } };
    const payload = JSON.stringify(route.body);
    res.writeHead(route.status, {
      "content-type": "application/json",
      "content-length": Buffer.byteLength(payload),
    });
    res.end(payload);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const EMPTY_PAGE = { items: [], cursor: null };

function seller(overrides: Record<string, unknown> = {}) {
  return {
    id: "weather",
    name: "Weather API",
    description: "Per-call forecast data.",
    endpoint: "https://weather.example/quote",
    category: "market-data",
    network: "stellar:testnet",
    price: {
      amount: "0.005",
      asset: { code: "USDC", contract: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA", decimals: 7 },
    },
    payTo: "GDHG4HY5Z2NEI3QAB4FDUBX4C4ONNYGVHCEQFUIOSSHHEQMJ5LGEHKRU",
    scheme: "exact",
    x402Version: 2,
    status: "verified",
    latestProbe: {
      probedAt: "2026-12-12T10:00:00Z",
      httpStatus: 402,
      latencyMs: 120,
      challengeValid: true,
    },
    uptime: { window: "30d", probes: 40, ok: 39, ratio: 0.975 },
    priceHistory: [],
    settlements: { txCount: 12, volumeByAsset: [], uniquePayers: 3, lastSettlementAt: null },
    ...overrides,
  };
}

describe("list_sellers", () => {
  it("says nothing is listed rather than returning a bare empty array", async () => {
    await withApi({ "/v1/sellers": { status: 200, body: EMPTY_PAGE } }, async (baseUrl) => {
      const text = await listSellers(createApiClient(baseUrl), {});
      const body = JSON.parse(text) as { count: number; note?: string };
      assert.equal(body.count, 0);
      assert.match(body.note ?? "", /only lists an endpoint after probing/i);
    });
  });

  it("summarises a listed seller and formats price with its asset code", async () => {
    await withApi(
      { "/v1/sellers": { status: 200, body: { items: [seller()], cursor: null } } },
      async (baseUrl) => {
        const body = JSON.parse(await listSellers(createApiClient(baseUrl), {})) as {
          sellers: Array<Record<string, unknown>>;
        };
        assert.equal(body.sellers[0]?.["price"], "0.005 USDC");
        assert.equal(body.sellers[0]?.["uptime"], "97.5% over 30d");
        assert.equal(body.sellers[0]?.["status"], "verified");
      },
    );
  });
});

describe("search_sellers", () => {
  it("echoes the criteria it applied, including nulls, so the caller can verify them", async () => {
    await withApi({ "/v1/sellers": { status: 200, body: EMPTY_PAGE } }, async (baseUrl) => {
      const body = JSON.parse(
        await searchSellers(createApiClient(baseUrl), { query: "weather", maxPrice: "0.01" }),
      ) as { criteria: Record<string, unknown>; matches: unknown[] };
      assert.equal(body.criteria["query"], "weather");
      assert.equal(body.criteria["maxPrice"], "0.01");
      assert.equal(body.criteria["category"], null);
      assert.equal(body.matches.length, 0);
    });
  });
});

describe("get_seller_trust", () => {
  it("reports probe evidence and calls zero settlements ambiguous, not bad", async () => {
    await withApi(
      {
        "/v1/sellers/weather": {
          status: 200,
          body: seller({
            settlements: {
              txCount: 0,
              volumeByAsset: [],
              uniquePayers: 0,
              lastSettlementAt: null,
            },
          }),
        },
        "/v1/settlements": { status: 200, body: EMPTY_PAGE },
      },
      async (baseUrl) => {
        const body = JSON.parse(
          await getSellerTrust(createApiClient(baseUrl), { id: "weather" }),
        ) as { observations: string[]; caveat: string };
        assert.ok(body.observations.some((o) => /HTTP 402 challenge in 120ms/.test(o)));
        assert.ok(body.observations.some((o) => /97.5% across 40 probes/.test(o)));
        assert.ok(body.observations.some((o) => /normal for a new seller/.test(o)));
        assert.match(body.caveat, /Absence of settlements is not proof/);
      },
    );
  });

  it("states the settlement count when there is one", async () => {
    await withApi(
      {
        "/v1/sellers/weather": { status: 200, body: seller() },
        "/v1/settlements": { status: 200, body: EMPTY_PAGE },
      },
      async (baseUrl) => {
        const body = JSON.parse(
          await getSellerTrust(createApiClient(baseUrl), { id: "weather" }),
        ) as { observations: string[] };
        assert.ok(
          body.observations.some((o) => /12 attributed settlement\(s\) from 3 unique payer\(s\)/.test(o)),
        );
      },
    );
  });

  it("describes an unreachable seller by its recorded error", async () => {
    await withApi(
      {
        "/v1/sellers/gone": {
          status: 200,
          body: seller({
            id: "gone",
            status: "unreachable",
            latestProbe: { probedAt: "x", httpStatus: 0, latencyMs: 0, challengeValid: false, error: "connect ECONNREFUSED" },
          }),
        },
        "/v1/settlements": { status: 200, body: EMPTY_PAGE },
      },
      async (baseUrl) => {
        const body = JSON.parse(
          await getSellerTrust(createApiClient(baseUrl), { id: "gone" }),
        ) as { observations: string[] };
        assert.ok(body.observations.some((o) => /ECONNREFUSED/.test(o)));
      },
    );
  });

  it("surfaces an API failure as a thrown error the MCP layer can report", async () => {
    await withApi({}, async (baseUrl) => {
      await assert.rejects(
        () => getSellerTrust(createApiClient(baseUrl), { id: "missing" }),
        /Waypoint API 404/,
      );
    });
  });
});
