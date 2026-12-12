#!/usr/bin/env node
/**
 * Waypoint MCP server.
 *
 * Exposes the registry to an agent over stdio so it can find a payable endpoint,
 * check whether anyone is actually paying it, and then pay it directly over
 * x402. The server never moves money — it only answers questions.
 *
 * ⚠️ stdout is the protocol channel. Anything written there corrupts the
 * JSON-RPC stream, so all logging goes to stderr.
 *
 *   node apps/mcp/src/index.ts
 *   WAYPOINT_API_URL=http://127.0.0.1:8787 node apps/mcp/src/index.ts
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import {
  createApiClient,
  getSellerTrust,
  listSellers,
  searchSellers,
} from "./api.ts";

const API_URL = process.env.WAYPOINT_API_URL ?? "http://127.0.0.1:8787";
const api = createApiClient(API_URL);

const networkSchema = z.enum(["stellar:testnet", "stellar:mainnet"]);

/** Turn a thrown error into a tool result rather than killing the process. */
async function asText(run: () => Promise<string>) {
  try {
    return { content: [{ type: "text" as const, text: await run() }] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[mcp] tool failed: ${message}`);
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: `Waypoint could not answer: ${message}. Is the API running at ${API_URL}?`,
        },
      ],
    };
  }
}

const server = new McpServer({ name: "waypoint", version: "0.1.0" });

server.registerTool(
  "list_sellers",
  {
    title: "List x402 sellers",
    description:
      "List endpoints that Waypoint has verified answer a real HTTP 402 x402 challenge on Stellar. " +
      "Every listing was earned by a probe, not submitted by a human. Returns an empty list when " +
      "nothing has qualified — that is a real answer, not an error.",
    inputSchema: {
      network: networkSchema.optional().describe("Stellar network to query. Defaults to testnet."),
      sort: z
        .enum(["volume", "price_asc", "recent_probe", "uptime"])
        .optional()
        .describe("Ordering. Defaults to volume (attributed settlements)."),
      limit: z.number().int().min(1).max(50).optional().describe("Maximum sellers to return."),
    },
  },
  async (args) =>
    asText(() =>
      listSellers(api, {
        network: args.network,
        sort: args.sort,
        limit: args.limit,
      }),
    ),
);

server.registerTool(
  "search_sellers",
  {
    title: "Search x402 sellers",
    description:
      "Find a verified x402 seller by text, category, asset or price ceiling, so you know what to pay " +
      "for and what it costs before spending anything.",
    inputSchema: {
      query: z.string().min(1).optional().describe("Free text matched against name, description, category and endpoint."),
      category: z.string().min(1).optional().describe("Exact category, e.g. market-data."),
      asset: z.string().min(1).optional().describe("Asset code the seller charges in, e.g. USDC."),
      maxPrice: z
        .string()
        .regex(/^\d+(\.\d+)?$/, "maxPrice must be a decimal amount")
        .optional()
        .describe("Upper bound on the quoted price, in the seller's asset."),
      network: networkSchema.optional(),
      limit: z.number().int().min(1).max(50).optional(),
    },
  },
  async (args) =>
    asText(() =>
      searchSellers(api, {
        query: args.query,
        category: args.category,
        asset: args.asset,
        maxPrice: args.maxPrice,
        network: args.network,
        limit: args.limit,
      }),
    ),
);

server.registerTool(
  "get_seller_trust",
  {
    title: "Get seller trust evidence",
    description:
      "Report what has actually been observed about one seller: its last probe, uptime across probes, " +
      "and attributed on-chain settlements. Returns evidence and explicit caveats, never a score.",
    inputSchema: {
      id: z.string().min(1).describe("Seller id, as returned by list_sellers or search_sellers."),
    },
  },
  async (args) => asText(() => getSellerTrust(api, { id: args.id })),
);

await server.connect(new StdioServerTransport());
console.error(`[mcp] waypoint ready (API ${API_URL}) — 3 tools, stdio transport`);
