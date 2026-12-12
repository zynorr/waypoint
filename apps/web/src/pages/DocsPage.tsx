import React from "react";
import { CodeBlock } from "../components/CodeBlock";
import { getApiBaseUrl } from "../lib/api";

const CURL_EXAMPLE = `# Set VITE_API_URL to point at a running instance; localhost is the default.
curl -s -G "http://localhost:8787/v1/sellers" \\
  --data-urlencode "network=stellar:testnet" \\
  --data-urlencode "asset=USDC" \\
  --data-urlencode "sort=volume" | jq .`;

const SELLERS_RESPONSE = `{
  "items": [
    {
      "id": "soroban-footprint-estimator",
      "name": "Soroban Footprint Estimator",
      "endpoint": "https://sim.soroban-tools.net/v2/footprint",
      "network": "stellar:testnet",
      "price": {
        "amount": "0.005",
        "asset": {
          "code": "USDC",
          "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
          "decimals": 7
        }
      },
      "status": "verified",
      "settlements": { "txCount": 1284, "uniquePayers": 64 }
    }
  ],
  "cursor": null
}`;

const MCP_CALL = `{
  "tool": "search_sellers",
  "arguments": {
    "category": "chain-intel",
    "asset": "USDC",
    "maxPrice": "0.01",
    "network": "stellar:testnet"
  }
}`;

const MCP_RESULT = `{
  "matches": [
    {
      "id": "soroban-footprint-estimator",
      "endpoint": "https://sim.soroban-tools.net/v2/footprint",
      "price": "0.005 USDC",
      "status": "verified",
      "uptimeRatio": 0.992
    }
  ]
}`;

const X402_CLIENT_TS = `// 1. Ask for the resource. A seller answers 402 with a challenge, not data.
const challenge = await fetch(sellerEndpoint);

//     The challenge names the terms:
//       { x402Version: 2, scheme: "exact", network: "stellar:testnet",
//         payTo: "G...", price: { amount: "0.005", asset: "USDC" } }

// 2. Sign a SEP-41 transfer for exactly those terms. Use the x402 client
//    library for your language, or sign the Soroban authorization entry
//    yourself with the paying key.

// 3. Replay the request with the signed payload. The seller (or its
//    facilitator) verifies and settles on-chain, then serves the data.`;

const ENDPOINTS = [
  { fn: "listSellers", path: "GET /v1/sellers", params: "q, category, network, asset, maxPrice, sort, cursor", returns: "Paged<Seller>" },
  { fn: "getSeller", path: "GET /v1/sellers/:id", params: "id", returns: "Seller" },
  { fn: "listSettlements", path: "GET /v1/settlements", params: "network, sellerId, asset, cursor", returns: "Paged<Settlement>" },
  { fn: "listRejected", path: "GET /v1/rejected", params: "network, cursor", returns: "Paged<RejectedCandidate>" },
  { fn: "getStats", path: "GET /v1/stats", params: "network, window", returns: "NetworkStats" },
  { fn: "listCategories", path: "GET /v1/categories", params: "—", returns: "string[]" },
];

export function DocsPage() {
  const configuredBase = getApiBaseUrl() || "http://localhost:8787";

  return (
    <div className="mx-auto max-w-[1120px] space-y-12 px-5 pt-8 sm:px-8 sm:pt-12">
      <div className="border-b border-[var(--border)] pb-6">
        <h1 className="avero-heading-grad text-[34px] font-semibold tracking-[-0.03em] sm:text-[42px]">
          Docs
        </h1>
        <p className="mt-1.5 max-w-[62ch] text-[15px] text-[var(--text-secondary)]">
          JSON API, MCP server tools, probe verification rules, and client payment loop.
        </p>
      </div>

      {/* Calling the API */}
      <section id="api" className="space-y-5 border-b border-[var(--border)] pb-12">
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text)]">
          Calling the API
        </h2>
        <p className="text-[14px] text-[var(--text-secondary)]">
          Base URL:{" "}
          <code className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-xs text-[var(--text)]">
            {configuredBase}
          </code>
        </p>

        <div className="avero-card overflow-hidden rounded-[20px]">
          <div className="overflow-x-auto [contain:layout]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)]">
                <tr className="h-10 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-4">Endpoint</th>
                  <th className="px-4">Query / Path</th>
                  <th className="px-4">Returns</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] font-mono text-xs">
                {ENDPOINTS.map((ep) => (
                  <tr key={ep.path} className="h-11">
                    <td className="px-4 font-medium text-[var(--text)]">{ep.path}</td>
                    <td className="px-4 text-[var(--text-secondary)]">{ep.params}</td>
                    <td className="px-4 text-[var(--accent)]">{ep.returns}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <CodeBlock code={CURL_EXAMPLE} language="bash" label="curl request" />
          </div>
          <div className="min-w-0">
            <CodeBlock code={SELLERS_RESPONSE} language="json" label="Example Paged<Seller> — illustrative" />
          </div>
        </div>
      </section>

      {/* MCP */}
      <section id="mcp" className="space-y-5 border-b border-[var(--border)] pb-12">
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text)]">
          MCP
        </h2>
        <p className="max-w-[68ch] text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
          MCP server (run locally, stdio transport):{" "}
          <code className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-xs text-[var(--text)]">
            node apps/mcp/dist/index.js
          </code>
          . Exposes three read-only discovery tools:{" "}
          <code className="font-mono text-xs text-[var(--text)]">list_sellers</code>,{" "}
          <code className="font-mono text-xs text-[var(--text)]">search_sellers</code>, and{" "}
          <code className="font-mono text-xs text-[var(--text)]">get_seller_trust</code>.
        </p>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <CodeBlock code={MCP_CALL} language="json" label="Tool call" />
          </div>
          <div className="min-w-0">
            <CodeBlock code={MCP_RESULT} language="json" label="Tool result" />
          </div>
        </div>
      </section>

      {/* How to get listed */}
      <section id="listing" className="avero-card space-y-4 rounded-[22px] p-6 sm:p-8">
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text)]">
          How to get listed
        </h2>
        <p className="font-mono text-xs font-medium text-[var(--accent)]">
          There is no submission form.
        </p>
        <ul className="max-w-[68ch] list-disc space-y-2.5 pl-5 text-[14.5px] leading-[1.65] text-[var(--text-secondary)]">
          <li>
            Waypoint&apos;s probe worker requests candidate HTTPS endpoints discovered from facilitator traffic and public manifests.
          </li>
          <li>
            An endpoint is marked <code className="font-mono text-xs text-[var(--text)]">verified</code> only when it responds with HTTP <code className="font-mono text-xs text-[var(--text)]">402</code> and a valid x402 v2 <code className="font-mono text-xs text-[var(--text)]">exact</code> challenge targeting a Stellar network and SEP-41 asset.
          </li>
          <li>
            Continued scheduled probes keep the seller verified; missed or malformed probes decay status to <code className="font-mono text-xs text-[var(--text)]">stale</code> and then <code className="font-mono text-xs text-[var(--text)]">unreachable</code>.
          </li>
        </ul>
      </section>

      {/* How to pay a seller */}
      <section id="paying" className="space-y-5">
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text)]">
          How to pay a seller
        </h2>
        <p className="max-w-[65ch] text-[14.5px] text-[var(--text-secondary)]">
          Query Waypoint for an endpoint matching your budget, then execute the standard x402 payment loop directly against the seller.
        </p>
        <CodeBlock code={X402_CLIENT_TS} language="ts" label="TypeScript x402 client loop" />
      </section>
    </div>
  );
}
