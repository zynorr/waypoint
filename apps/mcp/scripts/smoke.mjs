#!/usr/bin/env node
/**
 * End-to-end smoke test: spawns the MCP server, connects a real MCP client over
 * stdio, lists the tools and calls one.
 *
 * Requires the Waypoint API to be running:
 *   npm run start --workspace @waypoint/api
 *   node apps/mcp/scripts/smoke.mjs
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";

const API_URL = process.env.WAYPOINT_API_URL ?? "http://127.0.0.1:8787";
const entry = path.resolve(import.meta.dirname, "../src/index.ts");

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [entry],
  env: { ...process.env, WAYPOINT_API_URL: API_URL },
  stderr: "inherit",
});

const client = new Client({ name: "waypoint-smoke", version: "0.0.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log(`tools (${tools.length}):`);
for (const tool of tools) {
  console.log(`  - ${tool.name}: ${(tool.description ?? "").slice(0, 80)}…`);
}

const expected = ["get_seller_trust", "list_sellers", "search_sellers"];
const names = tools.map((t) => t.name).sort();
if (JSON.stringify(names) !== JSON.stringify(expected)) {
  console.error(`unexpected tool set: ${names.join(", ")}`);
  process.exitCode = 1;
}

const result = await client.callTool({ name: "list_sellers", arguments: {} });
const first = result.content?.[0];
const text = first && first.type === "text" ? first.text : "";
console.log(`\nlist_sellers returned ${text.length} bytes:`);
console.log(text.split("\n").slice(0, 12).join("\n"));

// The text must be valid JSON, because agents parse it.
try {
  JSON.parse(text);
  console.log("\ntool output parses as JSON ✓");
} catch {
  console.error("\ntool output is not JSON ✗");
  process.exitCode = 1;
}

await client.close();
