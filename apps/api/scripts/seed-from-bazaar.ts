#!/usr/bin/env node
/**
 * Seeds candidates.json from an x402 Bazaar.
 *
 *   npm run seed:bazaar
 *
 * A Bazaar listing is a *claim*, not a verification. This only writes candidate
 * URLs; `npm run probe` still decides what is listable, and a candidate that
 * fails its 402 check is recorded as pending or unreachable.
 *
 * Known noise in the Rail402 Bazaar, all handled here:
 *   - the same resource listed many times (dedupe by URL, keep the newest)
 *   - amount-in-path templates such as /users/:id, which a plain GET cannot probe
 *   - both networks mixed in one response
 *
 * Entries written by this script carry origin:"bazaar" so a later run replaces
 * them wholesale without touching hand-curated ones.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const BAZAAR = "https://testnet.rail402.dev/discovery/resources?limit=100";
const file = path.resolve(process.cwd(), "candidates.json");

interface BazaarAccept {
  scheme?: string;
  network?: string;
  amount?: string;
  asset?: string;
  payTo?: string;
}

interface BazaarItem {
  resource?: string;
  description?: string;
  mimeType?: string;
  lastUpdated?: string;
  accepts?: BazaarAccept[];
  extensions?: Record<string, unknown>;
}

const networkFlagIndex = process.argv.indexOf("--network");
const targetX402Network =
  networkFlagIndex === -1 ? "stellar:testnet" : (process.argv[networkFlagIndex + 1] ?? "stellar:testnet");
const internalNetwork = targetX402Network === "stellar:pubnet" ? "stellar:mainnet" : "stellar:testnet";

function slug(url: string): string {
  const parsed = new URL(url);
  const tail = parsed.pathname.replace(/\/+$/, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  const host = parsed.hostname.replace(/^www\./, "").replace(/[^a-z0-9]+/gi, "-");
  return `${host}${tail ? `-${tail}` : ""}`.toLowerCase().slice(0, 64);
}

function categoryOf(item: BazaarItem, url: string): string {
  const haystack = `${url} ${item.description ?? ""}`.toLowerCase();
  if (/weather|forecast|metar/.test(haystack)) return "weather";
  if (/price|market|oracle|quote/.test(haystack)) return "market-data";
  if (/translate|language/.test(haystack)) return "language";
  if (/mcp/.test(haystack)) return "agent-tools";
  if (/fortune|joke|entertainment/.test(haystack)) return "entertainment";
  if (/sketch|image|draw/.test(haystack)) return "media";
  return "other";
}

const res = await fetch(BAZAAR, { headers: { accept: "application/json" } });
if (!res.ok) {
  console.error(`[seed] bazaar returned HTTP ${res.status}`);
  process.exit(1);
}
const body = (await res.json()) as { items?: BazaarItem[] };
const items = body.items ?? [];
console.log(`[seed] ${items.length} bazaar entr(ies) fetched`);

const byResource = new Map<string, BazaarItem>();
let skippedTemplate = 0;
let skippedNetwork = 0;

for (const item of items) {
  const url = item.resource;
  if (!url) continue;

  const accept = (item.accepts ?? []).find(
    (candidate) => candidate.network === targetX402Network && candidate.scheme === "exact",
  );
  if (!accept) {
    skippedNetwork += 1;
    continue;
  }

  // A path segment like `:id` cannot be probed without a concrete value, and
  // inventing one would be fabricating a URL. Skip rather than guess.
  if (/\/:/.test(new URL(url).pathname)) {
    skippedTemplate += 1;
    continue;
  }

  const previous = byResource.get(url);
  if (previous && (previous.lastUpdated ?? "") > (item.lastUpdated ?? "")) continue;
  byResource.set(url, item);
}

console.log(
  `[seed] ${byResource.size} usable, ${skippedTemplate} templated, ${skippedNetwork} off-network`,
);

const seeded = [...byResource.entries()].map(([url, item]) => {
  const accept = (item.accepts ?? []).find((candidate) => candidate.network === targetX402Network);
  const bazaarInfo = (item.extensions as { bazaar?: { info?: { output?: { example?: unknown } } } })
    ?.bazaar?.info;
  const example = bazaarInfo?.output?.example;
  return {
    id: slug(url),
    name: url.replace(/^https?:\/\//, ""),
    description:
      item.description ??
      (example ? `Bazaar-listed resource returning ${JSON.stringify(example)}.` : "Bazaar-listed x402 resource."),
    endpoint: url,
    category: categoryOf(item, url),
    network: internalNetwork,
    origin: "bazaar",
    source: `Rail402 Bazaar ${BAZAAR} — listed ${item.lastUpdated ?? "unknown"}, payTo ${accept?.payTo ?? "?"}, amount ${accept?.amount ?? "?"}`,
    listedAmount: accept?.amount ?? null,
    listedPayTo: accept?.payTo ?? null,
  };
});

const existing = existsSync(file)
  ? (JSON.parse(readFileSync(file, "utf8")) as { candidates?: Array<Record<string, unknown>> })
  : {};
const kept = (existing.candidates ?? []).filter((candidate) => candidate["origin"] !== "bazaar");

/**
 * Identity of a resource for de-duplication: scheme-less host + path.
 *
 * A catalog can list the same endpoint as both `/weather` and
 * `/weather?city=Istanbul`. Those are one resource with an example parameter, not
 * two sellers — and since they resolve to the same `payTo`, listing both put one
 * seller on two cards. Query strings are therefore ignored here.
 */
function resourceKey(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return url.toLowerCase();
  }
}

// A hand-verified entry wins over a catalog import for the same resource, and a
// catalog entry that repeats another catalog entry is dropped.
const curated = new Set(kept.map((candidate) => resourceKey(String(candidate["endpoint"] ?? ""))));
const seenResource = new Set<string>();
const seededUnique = seeded.filter((candidate) => {
  const key = resourceKey(candidate.endpoint);
  if (curated.has(key) || seenResource.has(key)) return false;
  seenResource.add(key);
  return true;
});

const merged = {
  _note:
    "Candidate endpoints for the probe worker. A candidate is only listed after it answers HTTP 402 with a Stellar `exact` challenge carrying network, payTo, asset contract and amount. Entries with origin:bazaar were imported from Rail402's discovery API and carry the listing metadata they were derived from; entries without it were added by hand after a human saw them answer 402. Add nothing here that has not answered 402 or been published by a catalog.",
  _schema: {
    id: "stable slug, unique across networks",
    name: "display name",
    description: "one or two sentences, plain English",
    endpoint: "absolute https URL that is expected to answer 402",
    category: "free text; rendered as a filter chip",
    network: "stellar:testnet | stellar:mainnet",
    origin: "bazaar (imported) or omitted (hand-verified)",
    source: "where this URL was found",
  },
  candidates: [...kept, ...seededUnique].sort((a, b) =>
    String(a["id"]).localeCompare(String(b["id"])),
  ),
};

writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`, "utf8");
console.log(
  `[seed] wrote ${seededUnique.length} bazaar candidate(s) ` +
    `(${seeded.length - seededUnique.length} duplicate(s) dropped); ${kept.length} hand-verified kept`,
);
