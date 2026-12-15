#!/usr/bin/env node
/**
 * Makes the built bundle discoverable from either plausible project root.
 *
 * Vercel's error was [STATIC_BUILD_NO_OUT_DIR]: it looked for `dist` under its
 * project root and did not find it, even when the bundle had been written to the
 * repository root. Which root the project is configured with is a project
 * setting, not something this repository can see — so emit to both:
 *
 *   apps/web/dist   if Root Directory is apps/web
 *   dist            if Root Directory is the repository root
 *
 * Ten lines of duplication is cheaper than a deploy that depends on a checkbox
 * someone has to remember to tick correctly.
 */
import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const from = path.join(repoRoot, "apps", "web", "dist");
const to = path.join(repoRoot, "dist");

if (!existsSync(path.join(from, "index.html"))) {
  console.error(`[copy-dist] no build output at ${from} — did vite run?`);
  process.exit(1);
}

rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true, force: true });

console.log(`[copy-dist] apps/web/dist -> dist (both roots now have a bundle)`);
