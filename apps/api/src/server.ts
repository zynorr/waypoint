import { createServer } from "node:http";
import path from "node:path";

import { migrate, openDatabase } from "./db.ts";
import { handleRequest } from "./routes.ts";

/**
 * Waypoint read API.
 *
 *   npm run ingest     # fill the index from chain (see scripts/ingest.ts)
 *   npm start          # serve it
 *
 * Zero runtime dependencies: `node:http` for serving, `node:sqlite` for storage.
 */

function env(key: string, fallback: string): string {
  const value = process.env[key];
  return value === undefined || value === "" ? fallback : value;
}

// Read `.env` from the repository root and the app directory, in that order.
// `process.loadEnvFile` does not overwrite variables already present, so
// `PORT=9000 npm start` still beats the file — which is what people expect.
// A missing file is not an error: the defaults below are the whole configuration.
for (const file of [
  path.resolve(import.meta.dirname, "../../../.env"),
  path.resolve(process.cwd(), ".env"),
]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // no .env at this location; nothing to load
  }
}

const PORT = Number(env("PORT", "8787"));
const HOST = env("HOST", "127.0.0.1");
const DATABASE_URL = env("DATABASE_URL", "file:./waypoint.db");
// Comma-separated so a dev stack can be reached by both localhost and 127.0.0.1,
// or run on a non-default port, without editing source.
const CORS_ORIGINS = env("CORS_ORIGIN", "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

const dbFile = DATABASE_URL.startsWith("file:")
  ? DATABASE_URL.slice("file:".length)
  : DATABASE_URL;

const db = openDatabase(path.resolve(process.cwd(), dbFile));
migrate(db);

const server = createServer((req, res) => {
  // The web dev server runs on a different origin (3000 vs 8787), so every
  // response needs CORS or the browser blocks the response body. Echo the
  // caller's origin when it is on the allow-list, otherwise fall back to the
  // first configured one.
  const requestOrigin = req.headers.origin;
  const allowOrigin =
    requestOrigin !== undefined && CORS_ORIGINS.includes(requestOrigin)
      ? requestOrigin
      : (CORS_ORIGINS[0] ?? "http://localhost:3000");
  res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const started = performance.now();
  let response;
  try {
    response = handleRequest(db, req.method ?? "GET", req.url ?? "/");
  } catch (error) {
    // Surface the failure rather than returning a partial payload dressed as a
    // success. A 500 here means the index is unreadable, which is real news.
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[api] ${req.method} ${req.url} failed: ${message}`);
    res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "internal_error", message }));
    return;
  }

  const payload = JSON.stringify(response.body);
  res.writeHead(response.status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);

  const ms = (performance.now() - started).toFixed(1);
  console.log(`[api] ${response.status} ${req.method} ${req.url} (${ms}ms)`);
});

server.listen(PORT, HOST, () => {
  console.log(`[api] Waypoint API listening on http://${HOST}:${PORT}`);
  console.log(`[api] database ${path.resolve(process.cwd(), dbFile)}`);
  console.log(`[api] CORS origins ${CORS_ORIGINS.join(", ")}`);
});
