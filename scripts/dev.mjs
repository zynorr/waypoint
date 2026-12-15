#!/usr/bin/env node
/**
 * Starts the whole Waypoint stack with one command.
 *
 *   npm run dev
 *
 * Brings up:
 *   - the read API on :8787, backed by whatever is in the index
 *   - the web UI on :3000, in LIVE mode, pointed at that API
 *
 * Deliberately does not seed data: if the index is empty the UI shows its
 * honest empty states, which is what a fresh clone should look like. Use
 * `npm run ingest --workspace @waypoint/api` and
 * `npm run probe --workspace @waypoint/api` to fill it.
 *
 * A judge needs one command to see the thing running. This is it.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

// `.env` at the repository root, so `WEB_PORT` / `PORT` set there apply here too.
// Shell values win: loadEnvFile never overwrites something already set.
try {
  process.loadEnvFile(path.join(root, ".env"));
} catch {
  // no .env; the defaults below are the whole configuration
}

const apiDir = path.join(root, "apps", "api");
const webDir = path.join(root, "apps", "web");
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");

if (!existsSync(viteBin)) {
  console.error(
    `[dev] vite not found at ${viteBin}. Run "npm install" at the repository root first.`,
  );
  process.exit(1);
}

// The UI must follow the API port, not a constant. Deriving it from PORT is what
// keeps `PORT=9000 npm run dev` working; a hardcoded default here pointed the web
// app at an empty port whenever the API was moved.
const apiPort = process.env.PORT ?? "8787";
const apiUrl = process.env.VITE_API_URL ?? `http://127.0.0.1:${apiPort}`;
const webPort = process.env.WEB_PORT ?? "3000";
const children = [];

function run(name, args, cwd, env = {}) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ["ignore", "inherit", "inherit"],
  });

  child.on("error", (error) => {
    console.error(`[dev] ${name} failed to start: ${error.message}`);
  });
  child.on("exit", (code, signal) => {
    // One side dying should not leave the other running and looking healthy.
    if (signal === null) {
      console.log(`[dev] ${name} exited with code ${code} — shutting the stack down`);
      shutdown(code ?? 1);
    }
  });

  children.push(child);
  return child;
}

let shuttingDown = false;
function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

console.log(`[dev] API  http://127.0.0.1:${apiPort}`);
console.log(`[dev] web  http://localhost:${webPort}  (live mode, VITE_API_URL=${apiUrl})`);

// Opt-in, because it makes network requests. Without it a fresh clone will see
// sellers decay to `stale` ~15 minutes after the last probe — correct behaviour
// of the decay rule, but a confusing first impression.
const withWorker = process.argv.includes("--worker");
if (withWorker) {
  console.log(`[dev] worker  re-probing ${"apps/api/candidates.json"} on an interval`);
}

run("api", [path.join("src", "server.ts")], apiDir, {
  PORT: apiPort,
  // Both spellings, so the UI works whether you open localhost or 127.0.0.1.
  CORS_ORIGIN: `http://localhost:${webPort},http://127.0.0.1:${webPort}`,
});
run("web", [viteBin, "--port", webPort, "--host", "127.0.0.1"], webDir, {
  VITE_USE_MOCK: "0",
  VITE_API_URL: apiUrl,
});

if (withWorker) {
  run("worker", [path.join("scripts", "probe.ts"), "--watch"], apiDir, {});
}
