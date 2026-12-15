import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, it } from "node:test";

import { probeEndpoint } from "../src/probe.ts";

const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const PAY_TO = "GDHG4HY5Z2NEI3QAB4FDUBX4C4ONNYGVHCEQFUIOSSHHEQMJ5LGEHKRU";

/** Serves one canned response on an ephemeral port, for the duration of a test. */
async function withServer(
  status: number,
  body: string,
  run: (url: string) => Promise<void>,
  contentType = "application/json",
  extraHeaders: Record<string, string> = {},
): Promise<void> {
  const server = createServer((_req, res) => {
    res.writeHead(status, { "content-type": contentType, ...extraHeaders });
    res.end(body);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  try {
    await run(`http://127.0.0.1:${port}/quote`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function challenge(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    x402Version: 2,
    accepts: [
      {
        scheme: "exact",
        network: "stellar:testnet",
        payTo: PAY_TO,
        asset: USDC,
        maxAmountRequired: "50000",
        ...overrides,
      },
    ],
  });
}

describe("probeEndpoint", () => {
  it("verifies a complete Stellar exact challenge and keeps the raw body", async () => {
    const body = challenge();
    await withServer(402, body, async (url) => {
      const outcome = await probeEndpoint(url);

      assert.equal(outcome.status, "verified");
      assert.equal(outcome.probe.httpStatus, 402);
      assert.equal(outcome.probe.challengeValid, true);
      assert.deepEqual(outcome.terms, {
        network: "stellar:testnet",
        payTo: PAY_TO,
        assetContract: USDC,
        amountRaw: "50000",
      });
      // The raw bytes are evidence and must survive untouched.
      assert.equal(outcome.raw, body);
    });
  });

  it("maps a pubnet challenge onto our internal network name", async () => {
    await withServer(402, challenge({ network: "stellar:pubnet" }), async (url) => {
      const outcome = await probeEndpoint(url);
      assert.equal(outcome.status, "verified");
      assert.equal(outcome.terms?.network, "stellar:mainnet");
    });
  });

  it("treats a 200 as reached-but-not-payable, not as unreachable", async () => {
    await withServer(200, JSON.stringify({ ok: true }), async (url) => {
      const outcome = await probeEndpoint(url);
      // It answered, so it is `pending` — the same verdict the registry derives
      // for a reached endpoint that never produced usable terms. Calling it
      // `unreachable` would blame the network for a routing mistake.
      assert.equal(outcome.status, "pending");
      assert.equal(outcome.terms, null);
      assert.match(outcome.probe.error ?? "", /expected HTTP 402, got 200/);
    });
  });

  it("marks a non-JSON 402 as pending, not unreachable", async () => {
    await withServer(402, "<html>pay me</html>", async (url) => {
      const outcome = await probeEndpoint(url);
      // We reached it, so it is not unreachable — but we cannot list it.
      assert.equal(outcome.status, "pending");
      assert.match(outcome.probe.error ?? "", /not JSON/);
    });
  });

  it("marks a 402 with an unusable challenge as pending and names the reason", async () => {
    await withServer(402, challenge({ network: "eip155:8453" }), async (url) => {
      const outcome = await probeEndpoint(url);
      assert.equal(outcome.status, "pending");
      assert.match(outcome.probe.error ?? "", /Stellar `exact` challenge/);
    });
  });

  it("rejects a challenge missing payTo rather than inventing terms", async () => {
    await withServer(402, challenge({ payTo: undefined }), async (url) => {
      const outcome = await probeEndpoint(url);
      assert.equal(outcome.status, "pending");
      assert.equal(outcome.terms, null);
    });
  });

  it("rejects a non-numeric amount", async () => {
    await withServer(402, challenge({ maxAmountRequired: "0.005" }), async (url) => {
      const outcome = await probeEndpoint(url);
      assert.equal(outcome.status, "pending");
    });
  });

  it("reports a connection failure as unreachable with the reason", async () => {
    // Port 1 on loopback refuses instantly.
    const outcome = await probeEndpoint("http://127.0.0.1:1/quote", { timeoutMs: 2000 });
    assert.equal(outcome.status, "unreachable");
    assert.equal(outcome.probe.httpStatus, 0);
    assert.ok((outcome.probe.error ?? "").length > 0);
  });

  // Both live sellers probed on 2026-12-12 (paid-price-api.vercel.app and
  // demo.rail402.dev) return a JSON body of `{}` and put the terms base64 in
  // this header. Reading only the body silently finds nothing.
  it("reads the challenge from the Payment-Required header when the body is empty", async () => {
    const challenge = JSON.stringify({
      x402Version: 2,
      error: "Payment required",
      accepts: [
        {
          scheme: "exact",
          network: "stellar:testnet",
          amount: "10000",
          asset: USDC,
          payTo: PAY_TO,
          maxTimeoutSeconds: 300,
          extra: { areFeesSponsored: true },
        },
      ],
    });
    const encoded = Buffer.from(challenge, "utf8").toString("base64");

    await withServer(402, "{}", async (url) => {
      const outcome = await probeEndpoint(url);
      assert.equal(outcome.status, "verified");
      assert.equal(outcome.probe.challengeSource, "header");
      assert.deepEqual(outcome.terms, {
        network: "stellar:testnet",
        payTo: PAY_TO,
        assetContract: USDC,
        amountRaw: "10000",
      });
      // The stored raw evidence is the decoded challenge, not the empty body.
      assert.equal(outcome.raw, challenge);
    }, "application/json", { "payment-required": encoded });
  });

  it("still reads a challenge from the body when no header is present", async () => {
    await withServer(402, challenge(), async (url) => {
      const outcome = await probeEndpoint(url);
      assert.equal(outcome.status, "verified");
      assert.equal(outcome.probe.challengeSource, "body");
    });
  });
});
