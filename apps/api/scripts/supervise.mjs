#!/usr/bin/env node
/**
 * Runs the read API and its two writers inside one container.
 *
 *   node apps/api/scripts/supervise.mjs
 *
 * Three processes, one machine, one SQLite file:
 *
 *   api     long-lived HTTP reader (node:http)
 *   probe   `--watch`, re-probing every PROBE_INTERVAL_SECONDS
 *   ingest  every INGEST_INTERVAL_SECONDS, to pick up new settlements
 *
 * Why one process tree instead of one process per role: the index is
 * `node:sqlite` on a mounted volume. SQLite is fine with concurrent readers and
 * one writer at a time (WAL + busy_timeout), but every process has to be on the
 * *same* volume, which rules out splitting roles across machines.
 *
 * The order matters. `probe` runs first so sellers exist, because `ingest` links
 * each settlement to a seller by payout address — ingesting into an empty
 * registry stores real payments that stay `unattributed` until the next run.
 *
 * Children are restarted if they die. A single crash should not take the site
 * down, and it should not silently leave the index frozen either.
 */
import { spawn } from "node:child_process";
import path from "node:path";

import { migrate, openDatabase } from "../src/db.ts";
import { beat } from "../src/heartbeat.ts";

const apiDir = path.resolve(import.meta.dirname, "..");
const node = process.execPath;

const PROBE_INTERVAL = Number(process.env.PROBE_INTERVAL_SECONDS ?? "300");
const INGEST_INTERVAL = Number(process.env.INGEST_INTERVAL_SECONDS ?? "900");
const RESTART_DELAY_MS = 5_000;

const children = new Map();
let shuttingDown = false;

function run(name, args, extraEnv = {}) {
  const child = spawn(node, args, {
    cwd: apiDir,
    env: { ...process.env, ...extraEnv },
    stdio: ["ignore", "inherit", "inherit"],
  });

  children.set(name, child);

  child.on("error", (error) => {
    console.error(`[supervise] ${name} failed to spawn: ${error.message}`);
  });

  child.on("exit", (code, signal) => {
    children.delete(name);
    if (shuttingDown) return;
    console.error(
      `[supervise] ${name} exited (code=${code ?? "null"} signal=${signal ?? "none"}) — restarting in ${
        RESTART_DELAY_MS / 1000
      }s`,
    );
    setTimeout(() => {
      if (!shuttingDown) start(name);
    }, RESTART_DELAY_MS);
  });

  return child;
}

function start(name) {
  if (name === "api") return run("api", [path.join("src", "server.ts")]);
  if (name === "probe") {
    const seconds = Number.isFinite(PROBE_INTERVAL) && PROBE_INTERVAL >= 10 ? PROBE_INTERVAL : 300;
    return run("probe", [path.join("scripts", "probe.ts"), "--watch", "--interval", String(seconds)]);
  }
  throw new Error(`unknown role: ${name}`);
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("[supervise] shutting down");
  for (const child of children.values()) {
    if (!child.killed) child.kill("SIGTERM");
  }
  // Fly sends SIGTERM before SIGKILL; give children a moment to close the DB.
  setTimeout(() => process.exit(code), 2_000).unref();
}

process.on("SIGTERM", () => shutdown(0));
process.on("SIGINT", () => shutdown(0));

console.log(`[supervise] api + probe (every ${PROBE_INTERVAL}s) + ingest (every ${INGEST_INTERVAL}s)`);
console.log(`[supervise] database ${process.env.DATABASE_URL ?? "file:./waypoint.db"}`);
console.log(`[supervise] listening on ${process.env.HOST ?? "127.0.0.1"}:${process.env.PORT ?? "8787"}`);

/**
 * Heartbeat, so `/health` can prove the supervisor is alive.
 *
 * Deliberately non-fatal: if the database is not writable, the API should still
 * serve whatever is already in it. A missing beat is itself the signal — it shows
 * up in `/health` as `running: null` rather than crashing the container.
 */
try {
  const dbFile = (process.env.DATABASE_URL ?? "file:./waypoint.db").replace(/^file:/, "");
  const db = openDatabase(path.resolve(apiDir, dbFile));
  migrate(db);
  beat(db, "supervisor");
  setInterval(() => {
    try {
      beat(db, "supervisor");
    } catch (error) {
      console.error(`[supervise] heartbeat failed: ${error.message}`);
    }
  }, 30_000).unref();
} catch (error) {
  console.error(`[supervise] cannot write a heartbeat: ${error.message}`);
}

start("api");
start("probe");

/** Ingest is a short-lived script, so it is scheduled rather than supervised. */
let ingesting = false;
async function ingestOnce() {
  if (ingesting || shuttingDown) return;
  ingesting = true;
  await new Promise((resolve) => {
    const child = spawn(node, [path.join("scripts", "ingest.ts")], {
      cwd: apiDir,
      env: process.env,
      stdio: ["ignore", "inherit", "inherit"],
    });
    child.on("error", (error) => {
      console.error(`[supervise] ingest failed to spawn: ${error.message}`);
      resolve();
    });
    child.on("exit", (code) => {
      if (code !== 0) console.error(`[supervise] ingest exited with code ${code}`);
      resolve();
    });
  });
  ingesting = false;
}

if (Number.isFinite(INGEST_INTERVAL) && INGEST_INTERVAL > 0) {
  // Delayed first run: give `probe` time to publish sellers, so the first ingest
  // can actually attribute to them.
  setTimeout(() => {
    void ingestOnce();
    setInterval(() => void ingestOnce(), INGEST_INTERVAL * 1000);
  }, 30_000);
} else {
  console.log("[supervise] ingest disabled (INGEST_INTERVAL_SECONDS<=0)");
}
