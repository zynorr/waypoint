# UI Build Prompt — Waypoint

**How to use:** copy everything between the `BEGIN PROMPT` / `END PROMPT` markers into your UI agent as a single message. It is self-contained and assumes no prior context.

---

<!-- ==================== BEGIN PROMPT ==================== -->

# Waypoint — Front-End Build Brief

## 0. What you are building

**Waypoint** is the discovery and settlement-attribution layer for machine commerce on Stellar.

x402 is a protocol that lets AI agents pay for HTTP APIs per request, settling on Stellar. It works. But an agent with a funded wallet is still blind: there is no directory of which APIs accept payment, no way to compare their prices, no way to know if a seller is real, and no way for a seller to prove anyone is paying them.

Every other team in this ecosystem built x402 *plumbing* — facilitators, SDKs, middleware, spend limits. Waypoint builds the **market**:

1. **Registry** — sellers are listed only if Waypoint probed their endpoint and received a genuine `402 Payment Required` with a valid challenge. Trust is earned by a machine, not claimed by a human.
2. **Settlement ledger** — real x402 payments, attributed on-chain with no seller integration, every row linking to a real transaction.
3. **Consumption** — a JSON API and an MCP server so an agent can search the registry and pay a seller in one loop.

**The audience for this UI, in order:** hackathon judges (who will clone, run, and click things), Stellar developers, x402 sellers, AI agent builders.

You are building **the complete front end**: a marketing landing page and the full application. You are NOT building the indexer, the probe engine, or the API — those exist separately. Build against the data contract in §3.

---

## 1. Non-negotiable constraints

These override anything else in this document. Violating them fails the build.

**1.1 Never invent data.**
No fabricated numbers, no "trusted by" logos, no testimonials, no fake company names, no invented seller listings, no placeholder volume like "$2.4M processed". If a real value is unavailable, render the honest empty state in §7. A judge who spots one invented statistic will distrust the entire submission — that is the opposite of this product's thesis.

**1.2 Mock data must be visibly marked.**
You may develop against a local mock file. It must live in one place (`lib/mock-data.ts`), be gated behind `NEXT_PUBLIC_USE_MOCK=1`, and every mock record must carry `"_mock": true` so a banner renders: `Development data — not real settlements`. The banner must be impossible to miss and must disappear automatically when real data flows.

**1.3 Honesty is a feature, not an apology.**
The product's differentiator is that it publishes its own weaknesses. The **Rejected** tab (§6.3) shows payments the indexer *rejected*. Do not hide or soften it. Do not dress it up as an error state. It is evidence of rigour.

**1.4 No crypto-slop aesthetics.**
Explicitly forbidden: purple/blue gradients, glassmorphism, glow effects, emoji as iconography, sparkle/"AI" motifs, rocket ships, animated mesh backgrounds, fake terminal typos, "revolutionary"/"seamless"/"unleash" copy, invented metric cards that animate up on scroll.

**1.5 Every identifier is actionable.**
Any transaction hash or contract address must be monospace, truncated as `5a097845…db6733`, have a copy-on-click button, and link to Stellar Expert:
- Testnet tx → `https://stellar.expert/explorer/testnet/tx/{hash}`
- Mainnet tx → `https://stellar.expert/explorer/public/tx/{hash}`
- Testnet contract → `https://stellar.expert/explorer/testnet/contract/{id}`
- Mainnet contract → `https://stellar.expert/explorer/public/contract/{id}`

**1.6 Accessibility is not optional.**
WCAG AA contrast minimum (4.5:1 body text). Full keyboard navigation. Visible focus rings. Semantic landmarks. All icon-only buttons need `aria-label`. Respect `prefers-reduced-motion`.

---

## 2. Stack

- **Next.js 15** (App Router), **TypeScript** strict mode, **React 19**
- **Tailwind CSS v4** + **shadcn/ui** primitives (Button, Dialog, Table, Badge, Tooltip, Tabs, Command, Sheet, Skeleton)
- **Recharts** for the two charts only (settlement volume, price history)
- **lucide-react** icons — 16px, `stroke-width={1.5}`, never decorative
- **Geist Sans** + **Geist Mono** via `next/font`
- Server Components for data fetching; Client Components only where interaction demands it
- No state library. `useState` + URL search params.
- Data layer: one module `lib/api.ts` exporting typed functions. Every function reads `NEXT_PUBLIC_API_URL`. This is the only place `fetch` is called for app data.
- **Zero** external analytics, trackers, or third-party scripts beyond fonts.

Monorepo context: the UI lives in `apps/web`. Do not touch `packages/`, `apps/indexer`, or `apps/mcp`.

---

## 3. Data contract — build against this exactly

Do not invent fields. Do not rename fields. If you need a field that is not here, ask rather than invent one.

```ts
// ---------- shared ----------
type Network = "stellar:testnet" | "stellar:mainnet";
type AssetCode = "USDC" | "EURC" | "USDT0" | "PYUSD" | "XLM" | string;

interface Asset {
  code: AssetCode;
  contract: string;      // SEP-41 contract address, C...
  decimals: number;      // 7 on Stellar
}

interface Paged<T> { items: T[]; cursor: string | null; }

// ---------- registry ----------
type SellerStatus = "verified" | "stale" | "unreachable" | "pending";

interface PriceQuote {
  amount: string;        // decimal string, human units e.g. "0.001" — NEVER an integer of base units
  asset: Asset;
}

interface ProbeResult {
  probedAt: string;          // ISO 8601
  httpStatus: number;        // 402 expected
  latencyMs: number;
  challengeValid: boolean;
  challenge?: {             // the raw 402 body, for the "show me the proof" drawer
    x402Version: number;
    scheme: "exact";
    network: Network;
    payTo: string;
    price: PriceQuote;
  };
  error?: string;
}

interface Seller {
  id: string;                // stable slug
  name: string;
  description: string;       // 1-2 sentences, plain English
  endpoint: string;          // absolute https URL that was probed
  category: string;          // free text; UI renders as filter chips
  network: Network;
  price: PriceQuote;
  payTo: string;             // G... address
  scheme: "exact";
  x402Version: number;
  status: SellerStatus;
  latestProbe: ProbeResult | null;
  uptime: { window: "7d" | "30d"; probes: number; ok: number; ratio: number } | null;
  priceHistory: Array<{ observedAt: string; price: PriceQuote }>;
  settlements: {
    txCount: number;
    volumeByAsset: Array<{ asset: Asset; amount: string }>;
    uniquePayers: number;
    lastSettlementAt: string | null;
  };
  repoUrl?: string;
  docsUrl?: string;
  isSelf?: boolean;          // true for Waypoint's own listing
}

// ---------- settlements ----------
type Confidence = "confirmed" | "heuristic";

interface Settlement {
  txHash: string;
  network: Network;
  ledger: number;
  closedAt: string;              // ISO 8601
  facilitator: { name: string; feeAccount: string };
  channelSource: string;         // inner tx source account
  amount: string;                // human units
  asset: Asset;
  from: string;
  to: string;
  sellerId: string | null;       // null = unattributed (a real and common case)
  confidence: Confidence;
  evidence: {
    feeBump: boolean;
    innerFunction: "transfer";
    contractId: string;          // SEP-41 token contract
    signerMatched: boolean;
  };
}

// ---------- rejected (the honesty panel) ----------
interface RejectedCandidate {
  txHash: string;
  network: Network;
  observedAt: string;
  facilitatorName: string;
  feeAccount: string;
  reason:
    | "signer_not_known"
    | "failed_transaction"
    | "no_invoke_contract"
    | "inner_op_not_transfer"
    | "not_sep41_contract"
    | "no_auth_entry";   // reserved: Horizon does not expose the auth tree
  detail: string;               // e.g. "invoked current_seed on CA66... " or "transfer on CCW6... has arguments that do not match (Address, Address, i128)"
}

// ---------- network stats ----------
interface NetworkStats {
  network: Network;
  window: "24h" | "7d" | "30d";
  settlements: number;
  volumeByAsset: Array<{ asset: Asset; amount: string }>;
  uniqueSellers: number;
  uniquePayers: number;
  facilitators: string[];
  rejected: number;
  asOf: string;
}
```

### Endpoints (implement `lib/api.ts` against these)

| Function | Path | Returns |
|---|---|---|
| `listSellers({ q, category, network, asset, maxPrice, sort, cursor })` | `GET /v1/sellers` | `Paged<Seller>` |
| `getSeller(id)` | `GET /v1/sellers/:id` | `Seller` |
| `listSettlements({ network, sellerId, asset, cursor })` | `GET /v1/settlements` | `Paged<Settlement>` |
| `listRejected({ network, cursor })` | `GET /v1/rejected` | `Paged<RejectedCandidate>` |
| `getStats({ network, window })` | `GET /v1/stats` | `NetworkStats` |
| `listCategories()` | `GET /v1/categories` | `string[]` |

### Formatting rules (put these in `lib/format.ts`)

- **Amounts**: always render with the asset code, e.g. `0.001 USDC`. Never bare numbers. Use `Intl.NumberFormat` with `maximumFractionDigits` derived from magnitude — `0.001` not `0.0010000`.
- **Large volumes**: compact as `12.4K USDC` above 10,000, never as a dollar sign. These are token amounts, not USD. **Never render a `$` before a token amount.**
- **Addresses**: `GDTWXUDL…FHAD4` — first 6 and last 5 chars, middle ellipsis character `…`.
- **Hashes**: `5a097845…db6733`.
- **Timestamps**: relative (`3m ago`) with the absolute ISO in a `title` attribute.
- **Counts**: `1,284`, tabular numerals.

---

## 4. Routes

```
/                     landing (marketing)
/registry             seller directory
/registry/[id]        seller detail
/settlements          settlement ledger  (tab: Settlements | Rejected)
/docs                 API + MCP usage
```

Global nav (sticky, 56px, hairline bottom border): `Waypoint` wordmark left · `Registry` `Settlements` `Docs` · `GitHub` icon-button right. Active route gets accent underline. Mobile: shadcn `Sheet`.

A **network switcher** (`Testnet` / `Mainnet`, shadcn `Tabs` pill) sits in the header on `/registry` and `/settlements`. Persist choice in the URL (`?network=`) — never in localStorage, so links stay shareable.

---

## 5. Landing page `/` — section by section

Write the copy exactly as given. Do not embellish it.

### 5.1 Hero
- H1 (Geist Sans, 56–72px, `font-semibold`, `tracking-tight`, max 2 lines):
  **Agents can pay. They can't shop.**
- Sub (18–20px, `text-secondary`, max-w-[62ch]):
  **Waypoint is the probe-verified registry of x402 sellers on Stellar — and the ledger that proves they're getting paid. Attribution is read from the chain. Sellers integrate nothing.**
- CTAs: primary `Browse the registry` → `/registry`; secondary ghost `See the attribution rule` → `#attribution`
- **Live stat row** (3 cells, hairline dividers, mono numerals): `Sellers verified` · `Settlements indexed` · `Rejected candidates`. Fed by `getStats()`. **If the API fails or returns zero, render `—` with the caption `not yet indexed`. Never show `0` styled as an achievement. Never animate a count-up.**

### 5.2 The problem (id `#problem`)
Three stacked cards, numbered `01 / 02 / 03`, no icons:

- **01 — No directory.** An agent with a funded wallet has nowhere to look. There is no list of APIs that accept x402 on Stellar.
- **02 — No price signal.** Two sellers can charge wildly different amounts for the same data, and nothing compares them.
- **03 — No proof.** A seller cannot show a customer, an investor, or an auditor that anyone is actually paying them.

Closing line, `text-secondary`, max-w-[62ch]: **Everyone built the plumbing. Nobody built the market.**

### 5.3 How attribution works (id `#attribution`) — **the most important section**
Two-column on desktop (`lg:grid-cols-2`, gap-16).

**Left — the rule.** A bordered inset panel, `bg-surface`, mono, generous line-height:

```
(fee_account ∈ facilitator signers)          ← published at /supported
            OR
(source_account ∈ signer ∧ ¬fee_bump)        ← single-signer fallback

∧  inner op = invoke_host_function → transfer   ← SEP-41 token
∧  carries a Soroban auth entry
```

Below it, three one-line notes explaining why each clause exists.

**Right — the false positive.** An amber-tinted callout panel, **not** a code block:

> **The obvious filter is wrong.**
> Filtering on the fee account alone over-counts. This transaction is fee-bumped by a live facilitator and is *not* a payment — the inner operation is `invoke_host_function → InvokeContract`, with a parameter named `current_seed`.
> `f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303` (testnet, link out)
> Waypoint rejects it — and shows you that it did.

This section is the credibility of the entire product. Give it space. Do not compress it.

### 5.4 Registry preview
Heading `Verified sellers` + `View all →`. Render **6 real** `Seller` cards from `listSellers({ sort: "volume" })`. If fewer than 6 exist, render what exists — do not pad. If zero, render the empty state in §7.

### 5.5 Settlement ticker
Heading `Latest settlements`. A dense 6-row table reusing the component from §6.3. Every hash links out. Include the `confidence` badge — never omit it.

### 5.6 Two-column value props
- **For sellers — `Get verified, not listed.`** Waypoint probes your endpoint on a schedule. If it answers `402` with a valid challenge, you're in. If it stops, you decay to `stale`. You never submit a form and you never report your own numbers.
- **For agents — `One call to find, one call to pay.`** Point your agent at the MCP server or the JSON API. Search by category, price ceiling and asset, then pay the seller directly over x402. Include a short block with the MCP tool names.

### 5.7 Limitations — **do not omit**
Heading `What this doesn't do`. Plain list, `text-secondary`, no defensiveness:
- Attribution depends on a facilitator publishing its signers. A seller using an unlisted facilitator will not be counted.
- The registry only contains endpoints Waypoint could reach and probe. It is not exhaustive and does not claim to be.
- Testnet volumes are small. The numbers are real, and they are early.
- x402 only. MPP sessions are not indexed yet.

### 5.8 Footer
Wordmark, one-line description, links: Docs · Registry · Settlements · GitHub · Stellar Expert. One closing line: `Built for Stellar Hacks: Full Orbit. Data read from Stellar testnet and mainnet.` No newsletter, no invented social icons, no legal pages that don't exist.

---

## 6. Application screens

### 6.1 `/registry` — directory
- Header: H1 `Registry`, sub: `Every seller here answered a real 402 challenge.`
- Toolbar: search input (debounced 300ms, writes `?q=`), category chips (multi-select), asset filter, sort select (`Volume`, `Price ↑`, `Recent probe`, `Uptime`). **All filter state lives in the URL.**
- Body: responsive card grid `sm:grid-cols-2 xl:grid-cols-3`, gap-4
- **`SellerCard`** — bordered, `rounded-lg`, `p-5`, hover raises border to accent at 40% (no transform, no shadow bloom):
  - Top row: `name` (semibold 16px) + `StatusBadge` right-aligned
  - `description` clamped to 2 lines
  - Price `0.001 USDC` in mono 20px — the visual anchor of the card
  - Meta row, 12px secondary, dot-separated: `market-data` · `testnet` · `uptime 99.2%`
  - Footer: `1,284 payments` · `last probe 3m ago`
  - Whole card is a link; focus ring on the card, not inner text
- Result count above grid (`12 sellers`). Skeleton cards while loading.

### 6.2 `/registry/[id]` — seller detail
Two columns `lg:grid-cols-3` (content `col-span-2`, sidebar `col-span-1`).

**Main column**
- H1 + `StatusBadge` + category/network line
- `description`
- **Probe panel**: last probed (relative + ISO in `title`), HTTP status, latency, challenge valid. A `Show the 402 challenge` button opening a shadcn `Dialog` with the raw `latestProbe.challenge` as syntax-highlighted read-only JSON + copy button. **This is the "trust is earned" proof — give it a real button, not a text link.**
- **Price history** chart (Recharts `LineChart`, 160px, no gridlines but one dotted baseline, no legend). If `priceHistory.length < 2`, render `Not enough observations yet` instead of a flat line.
- **Settlements** table for this seller, reusing §6.3.

**Sidebar (sticky, `top-20`)**
- Price card: amount + asset code, large mono; `payTo` with copy; `endpoint` with external-link icon
- `scheme: exact` · `x402 v2` · network
- Payment stats: `txCount`, `uniquePayers`, `lastSettlementAt`, volume by asset
- Actions: `Copy endpoint` · `View on Stellar Expert` · `Repo` / `Docs` if present
- If `isSelf`, a bordered note: `This is Waypoint's own listing. It is probed by the same worker as every other seller.`

### 6.3 `/settlements` — ledger
- H1 `Settlements` + `as of {asOf}`
- **Stats strip**: 4 cells, hairline dividers — `Settlements`, `Unique payers`, `Facilitators`, `Rejected`. Mono numerals.
- `Tabs`: **Settlements** | **Rejected**
- **Settlements tab**: filters (network, asset, seller) + table.
  Columns: `Time` · `Seller` · `Amount` · `Asset` · `From` · `To` · `Facilitator` · `Tx` · `Confidence`
  - `Seller` links to `/registry/[id]`, or a muted `unattributed` when `sellerId` is null
  - `From`/`To` truncated with copy buttons
  - `Tx` = hash + external link
  - `Confidence` badge: `confirmed` (success) / `heuristic` (amber)
  - Rows `h-11`, hairline dividers, hover `bg-surface-hover`. No zebra striping.
  - Row click opens a `Sheet` with the full `evidence` object plus one plain-English sentence: `Fee account matched a published facilitator signer, and the inner operation was a SEP-41 transfer with an auth entry.`
- **Rejected tab** — `RejectedCandidate` rows with `reason` badge, `detail` (mono), facilitator, tx link. Above the table, `text-secondary`:
  `These transactions matched a facilitator's fee account but were not payments. We record them so our own filter is auditable.`
  **Never hide this tab behind a menu or a toggle that defaults off.**

### 6.4 `/docs`
- `Calling the API` — base URL, all 6 endpoints, `curl` example, response shape
- `MCP` — server URL, tools (`list_sellers`, `search_sellers`, `get_seller_trust`), one JSON tool call + result
- `How to get listed` — the probe rules in 3 bullets, and explicitly: `There is no submission form.`
- `How to pay a seller` — the x402 client loop in ~10 lines of TypeScript
- Copy button on every code block. Build one `<CodeBlock>` component; never paste styled `<pre>` tags.

---

## 7. States — implement all of these

| State | Behaviour |
|---|---|
| **Loading** | Skeletons that match the final layout's dimensions exactly. No spinners in the middle of the page. |
| **Empty (no sellers)** | Centered panel: `No sellers indexed yet.` / `Waypoint lists a seller only after probing it and receiving a valid 402 challenge. Nothing has passed that check on this network.` Plus `Read how verification works →` |
| **Empty (no settlements)** | `No settlements attributed yet.` / `Attribution requires a facilitator that publishes its signers. Nothing has been matched on this network.` |
| **API error** | Inline bordered panel at the section level, not a full-page takeover: `Couldn't reach the indexer.` + `Retry` button. The rest of the page must still render. |
| **Stale seller** | `StatusBadge` amber `stale`; card still visible; detail page shows a note: `This seller hasn't answered a probe recently. It stays listed while the data is still useful.` |
| **Unreachable** | `StatusBadge` muted `unreachable`; sorted to the end of the registry; detail page keeps history visible. |
| **Partial data** | Any nullable field renders `—`. Never `0`, never `null`, never `undefined`, never an empty string. |

**`StatusBadge`** — `verified` success (filled dot + text) · `stale` amber · `unreachable` muted grey · `pending` outline. Dot 6px, 8px gap, `rounded-full`, `text-xs`, `font-medium`. No icon libraries inside badges.

---

## 8. Design system

**Direction:** infrastructure instrumentation. Think Grafana, Linear, Vercel dashboards — dense, quiet, precise. The data is the decoration. One accent colour, used only for primary actions and the one thing you want clicked. Absolute restraint everywhere else.

### 8.1 Colour — dark first, light theme required

```css
/* dark (default) */
--bg:            #08090A;
--surface:       #0F1012;
--surface-hover: #16181B;
--border:        #222428;   /* hairline, always 1px */
--border-strong: #2E3136;
--text:          #E8EAED;
--text-secondary:#9BA1A9;
--text-muted:    #6B7178;
--accent:        #FFB224;   /* signal amber — nods to Stellar's yellow without copying it */
--accent-ink:    #0A0A0B;   /* text on accent fills */
--success:       #3FB950;
--warning:       #D29922;
--danger:        #F85149;

/* light */
--bg:            #FFFFFF;
--surface:       #FAFAF9;
--border:        #E4E4E7;
--text:          #0A0A0B;
--text-secondary:#52525B;
--accent:        #A66100;   /* darkened to hold 4.5:1 on white */
```

The accent appears on: the primary CTA, active nav underline, focus rings, and `verified` accents. **Nowhere else.** No accent gradients, no accent-tinted section backgrounds except the single false-positive callout.

### 8.2 Type
- UI: **Geist Sans**. Data, hashes, addresses, code, all numerals: **Geist Mono**.
- Scale: `12 / 13 / 14 / 16 / 20 / 24 / 32 / 48 / 64`. Body 14px. Never below 12px.
- Headings `font-semibold`, `tracking-tight`. Never `font-black`. Never `uppercase` beyond 2 words.
- All numerals in tables and stats: `font-variant-numeric: tabular-nums`.

### 8.3 Layout & surface
- Max content width `1120px`; gutter `24px` mobile / `40px` desktop.
- Section rhythm `96px` desktop / `56px` mobile.
- Radii: `6px` controls, `8px` cards/panels, `12px` dialogs. Nothing pill-shaped except badges.
- Borders: **1px `--border` on everything.** No drop shadows except modals/sheets. Depth comes from the surface step, not from shadows.
- Grid gaps: `16px` cards, `8px` inline controls.

### 8.4 Motion
- Exactly two animations exist: 150ms opacity fade on data load, and 150ms border-colour transition on hover.
- No translate, no scale, no parallax, no count-up, no scroll reveal.
- Honour `prefers-reduced-motion: reduce` → all transitions `none`.

### 8.5 Component inventory — build all of these, all in `components/`

| Component | Notes |
|---|---|
| `StatusBadge` | 4 variants, dot + label |
| `PriceTag` | mono amount + asset code, `size: sm \| lg` |
| `CopyableAddress` | truncate, copy-on-click, toast confirm, `kind: account \| hash \| contract` |
| `ExternalLink` | adds `↗` and `rel="noopener noreferrer"` |
| `TxLink` | `CopyableAddress` + Stellar Expert href, network from prop |
| `StatCell` | label + value + optional footnote, `—` fallback |
| `DataTable` | columns def, sticky head, hairline rows, skeleton body, empty slot. One implementation reused by 3 screens |
| `EmptyState` | heading, body, optional action |
| `ErrorPanel` | inline, bordered, `Retry` |
| `CodeBlock` | lightweight highlighter, copy button, `language` prop |
| `SellerCard` | per §6.1 |
| `ChallengeDialog` | wraps `CodeBlock` in a shadcn `Dialog` |
| `SettlementSheet` | shadcn `Sheet`, renders `evidence` |
| `NetworkSwitcher` | shadcn `Tabs`, URL-backed |
| `FilterBar` | search + chips + select, URL-backed |
| `SectionHeading` | h2 + optional right-aligned action |

### 8.6 Copy voice
Terse, declarative, specific. Prefer a number over an adjective.
- Good: `595 settlements in the last 24 hours.`
- Bad: `Lightning-fast, seamless payments at scale.`
- Never: `revolutionary`, `unleash`, `empower`, `next-generation`, `game-changing`, `seamless`, `effortless`.
- Address the reader as `you` only in the seller/agent sections. Everywhere else, state facts.

---

## 9. Scope — do NOT build these

Wallet connection · auth/login · user accounts · admin panel · seller submission form · transaction submission · a dark/light *toggle* (theme follows `prefers-color-scheme` only) · i18n · blog · pricing page · email capture · comments · third-party analytics · invented legal pages.

If you believe one of these is needed, stop and ask.

---

## 10. Definition of done

Complete only when **every** item passes:

1. `pnpm build` and `pnpm typecheck` pass with zero errors and zero `any` in `lib/` and `components/`.
2. All 5 routes render at `1280px`, `768px`, `375px` with no horizontal overflow and no layout shift.
3. Every state in §7 is reachable and visually correct — expose a `/dev-states` route or `?state=` flag and **leave it in the repo** so a reviewer can check them.
4. With `NEXT_PUBLIC_USE_MOCK=0` and no API running, every page renders its error/empty state gracefully. No white screen, no unhandled rejection.
5. Every hash and address links to the correct Stellar Expert network. Open one testnet and one mainnet URL to confirm.
6. Keyboard-only walkthrough: nav → registry → seller card → challenge dialog → close → back. Focus always visible, never trapped.
7. Zero occurrences of `$` immediately before a token amount. Grep for it.
8. Zero fabricated content. Grep for `lorem`, `example.com`, `acme`, `Your Company`, `testimonial`, `trusted by`, and any hardcoded volume figure outside `lib/mock-data.ts`.
9. Lighthouse on `/`: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95.
10. `apps/web/README.md` documents env vars, how to run on mock data, and how to point at the real API.
11. A 30-second recording of the flow — landing → registry → seller detail → challenge dialog → settlements → rejected tab — saved as `docs/demo-ui.mp4` or `.gif`. If you cannot record, produce `docs/demo-ui.md` with the exact click path.

**Before writing any code**, reply with:
(a) the component tree you intend to build,
(b) the order you'll build it in,
(c) any field in the §3 data contract you believe is missing for a screen to work.

Then wait for approval.

<!-- ==================== END PROMPT ==================== -->

---

## Notes for you (not part of the prompt)

- **The data contract in §3 is the handshake.** Your UI agent builds against it; the indexer must serve exactly it. If the agent asks for a field that isn't there, that's a real gap — fix the contract in both places, not just the UI.
- **§5.3 is the submission.** "The obvious filter is wrong" with the `current_seed` tx is the single strongest asset Waypoint has. If the landing page renders that section small and grey, the UI has failed even if everything else is beautiful.
- **§5.7 and §6.3's Rejected tab are deliberate.** Publishing your own false-positive rate is the cheapest credibility available and almost nobody does it.
- **Point the agent at a mock file first, then swap `NEXT_PUBLIC_API_URL`.** Do not let it block on a backend that doesn't exist yet.




