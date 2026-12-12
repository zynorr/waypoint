import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import {
  buildSignerMap,
  discoverAll,
  discoverSigners,
  fromX402NetworkId,
  SignerDiscoveryError,
  toX402NetworkId,
} from "../src/index.ts";
import type { FacilitatorConfig } from "../src/index.ts";

const FIXTURES = path.resolve(import.meta.dirname, "../../../fixtures");

interface SignerFixture {
  url: string;
  network: "stellar:testnet" | "stellar:mainnet";
  response: { signers: Record<string, string[]> };
}

const recorded = JSON.parse(
  readFileSync(path.join(FIXTURES, "testnet-facilitator-signers.json"), "utf8"),
) as SignerFixture;

const BASE_CONFIG: FacilitatorConfig = {
  name: "OpenZeppelin Relayer",
  url: recorded.url,
  network: recorded.network,
};

type Stub = (url: string, init?: RequestInit) => Response | Promise<Response>;

function stubFetch(handler: Stub): typeof fetch {
  return (async (input: unknown, init?: RequestInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : String((input as { url?: string }).url ?? input);
    return handler(url, init);
  }) as unknown as typeof fetch;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("discoverSigners", () => {
  it("reads the published signers from the recorded /supported payload", async () => {
    const discovery = await discoverSigners(
      BASE_CONFIG,
      stubFetch(() => json(recorded.response)),
    );

    assert.deepEqual(discovery.signers, recorded.response.signers["stellar:testnet"]);
    assert.equal(discovery.facilitator, "OpenZeppelin Relayer");
    assert.equal(discovery.network, "stellar:testnet");
    assert.equal(
      discovery.source,
      "https://channels.openzeppelin.com/x402/testnet/supported",
    );
  });

  it("normalises a trailing slash in the base URL", async () => {
    const discovery = await discoverSigners(
      { ...BASE_CONFIG, url: `${recorded.url}/` },
      stubFetch(() => json(recorded.response)),
    );
    assert.equal(
      discovery.source,
      "https://channels.openzeppelin.com/x402/testnet/supported",
    );
  });

  it("sends the bearer token only when an api key is configured", async () => {
    const seen: Array<Record<string, string>> = [];
    const fetchImpl = stubFetch((_url, init) => {
      seen.push((init?.headers ?? {}) as Record<string, string>);
      return json(recorded.response);
    });

    await discoverSigners({ ...BASE_CONFIG, apiKey: "test-key" }, fetchImpl);
    assert.equal(seen[0]?.authorization, "Bearer test-key");

    await discoverSigners(BASE_CONFIG, fetchImpl);
    assert.equal(seen[1]?.authorization, undefined);
  });

  it("explains how to obtain a key when /supported returns 401", async () => {
    await assert.rejects(
      () => discoverSigners(BASE_CONFIG, stubFetch(() => json({}, 401))),
      (error: unknown) => {
        assert.ok(error instanceof SignerDiscoveryError);
        assert.match(error.message, /401/);
        assert.match(error.message, /testnet\/gen/);
        return true;
      },
    );
  });

  it("refuses an empty signer list rather than silently attributing nothing", async () => {
    await assert.rejects(
      () => discoverSigners(BASE_CONFIG, stubFetch(() => json({ signers: {} }))),
      (error: unknown) => {
        assert.ok(error instanceof SignerDiscoveryError);
        assert.match(error.message, /no signers for stellar:testnet/);
        return true;
      },
    );
  });

  it("refuses a malformed signer", async () => {
    await assert.rejects(
      () =>
        discoverSigners(
          BASE_CONFIG,
          stubFetch(() => json({ signers: { "stellar:testnet": ["not-an-address"] } })),
        ),
      (error: unknown) => {
        assert.ok(error instanceof SignerDiscoveryError);
        assert.match(error.message, /malformed signer/);
        return true;
      },
    );
  });
});

describe("buildSignerMap", () => {
  it("maps each signer to its facilitator", () => {
    const map = buildSignerMap([
      {
        facilitator: "OpenZeppelin Relayer",
        network: "stellar:testnet",
        signers: ["GAAA", "GBBB"],
        fetchedAt: "2026-12-11T00:00:00Z",
        source: "https://example.test/supported",
      },
    ]);

    assert.equal(map.get("GAAA"), "OpenZeppelin Relayer");
    assert.equal(map.get("GBBB"), "OpenZeppelin Relayer");
    assert.equal(map.size, 2);
  });
});

describe("x402 network ids", () => {
  it("looks up mainnet signers under stellar:pubnet, not stellar:mainnet", async () => {
    const payload = {
      signers: { "stellar:pubnet": ["GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN"] },
    };

    const discovery = await discoverSigners(
      { ...BASE_CONFIG, network: "stellar:mainnet" },
      stubFetch(() => json(payload)),
    );

    assert.deepEqual(discovery.signers, payload.signers["stellar:pubnet"]);
    // Internally we keep our own vocabulary.
    assert.equal(discovery.network, "stellar:mainnet");
  });

  it("does not find mainnet signers published under the wrong key", async () => {
    const wrongKey = {
      signers: { "stellar:mainnet": ["GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN"] },
    };

    await assert.rejects(
      () =>
        discoverSigners(
          { ...BASE_CONFIG, network: "stellar:mainnet" },
          stubFetch(() => json(wrongKey)),
        ),
      (error: unknown) => {
        assert.ok(error instanceof SignerDiscoveryError);
        assert.match(error.message, /stellar:pubnet/);
        return true;
      },
    );
  });

  it("maps ids both ways and refuses unknown ones", () => {
    assert.equal(toX402NetworkId("stellar:mainnet"), "stellar:pubnet");
    assert.equal(toX402NetworkId("stellar:testnet"), "stellar:testnet");
    assert.equal(fromX402NetworkId("stellar:pubnet"), "stellar:mainnet");
    assert.equal(fromX402NetworkId("stellar:testnet"), "stellar:testnet");
    assert.equal(fromX402NetworkId("stellar:futurenet"), null);
  });

  // Rail402 publishes 25+ signers under a single `stellar:*` wildcard key rather
  // than per-network keys (verified live 2026-12-12). Requiring an exact key
  // would have rejected a working facilitator.
  it("accepts a stellar:* wildcard signer key", async () => {
    const wildcard = {
      kinds: [{ x402Version: 2, scheme: "exact", network: "stellar:testnet" }],
      extensions: ["bazaar"],
      signers: { "stellar:*": ["GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"] },
    };

    const discovery = await discoverSigners(BASE_CONFIG, stubFetch(() => json(wildcard)));
    assert.deepEqual(discovery.signers, wildcard.signers["stellar:*"]);
  });

  it("still prefers an exact network key over the wildcard", async () => {
    const both = {
      signers: {
        "stellar:testnet": ["GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN"],
        "stellar:*": ["GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"],
      },
    };

    const discovery = await discoverSigners(BASE_CONFIG, stubFetch(() => json(both)));
    assert.deepEqual(discovery.signers, both.signers["stellar:testnet"]);
  });
});

describe("discoverAll", () => {
  it("keeps working facilitators when another one fails", async () => {
    const configs: FacilitatorConfig[] = [
      BASE_CONFIG,
      { name: "Broken", url: "https://broken.test/x402", network: "stellar:testnet" },
    ];

    const { discoveries, failures } = await discoverAll(
      configs,
      stubFetch((url) =>
        url.startsWith("https://broken.test")
          ? json({}, 503)
          : json(recorded.response),
      ),
    );

    assert.equal(discoveries.length, 1);
    assert.equal(discoveries[0]?.facilitator, "OpenZeppelin Relayer");
    assert.equal(failures.length, 1);
    assert.equal(failures[0]?.facilitator, "Broken");
    assert.match(failures[0]?.error ?? "", /503/);
  });
});
