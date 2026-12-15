<p align="center"><img src="docs/logo.png" width="104" alt="Waypoint logo: a white waypoint pin with a hole, on an indigo tile"></p>

# Waypoint

**Agents can pay. They can't shop.**

**→ [Live demo](https://waypoint-78.vercel.app) · [Live API + worker health](https://waypointapi-production.up.railway.app/health) · [3-minute narrated walkthrough](https://www.loom.com/share/d8aade98c9bc4a94befe345253d2ff0e) · [Source](https://github.com/zynorr/waypoint)**

x402 lets an AI agent pay for an HTTP API per request, settled on Stellar. The
paying works. The shopping does not: an agent with a funded wallet cannot find out
which APIs accept payment, what they cost, whether a seller is real, or whether
anyone else is actually paying them.

Waypoint is the market for that. Three pieces, all in this repository:

| Piece | What it does |
|---|---|
| **Registry** | An endpoint is listed only after Waypoint probed it and received a real `402 Payment Required` with a usable challenge. There is no submission form. A listing is earned by a machine, not claimed by a human. |
| **Ledger** | Real x402 settlements, attributed from the chain. Sellers integrate nothing: no SDK, no webhook, no self-reported numbers. |
| **Consumption** | A JSON API and an MCP server, so an agent can find an endpoint by price and pay it in one loop. |

Built for **Stellar Hacks: Full Orbit**.

---

## Start here

If you are reviewing this, three things are worth your time and everything else
can wait.

1. **`fixtures/current-seed-false-positive.json`** — a real testnet transaction
   that a naive filter counts as a payment. It is not one. That case is what
   [`packages/core/src/attribution.ts`](packages/core/src/attribution.ts) was
   written to reject, and a test keeps it rejected.
2. **The Evidence section below** — one payment this repo made, and the same
   payment found again from the chain, with hashes you can open.
3. **`npm run dev`** — the whole stack on two ports. No build step, no database
   to provision.

The **[3-minute narrated walkthrough](https://www.loom.com/share/d8aade98c9bc4a94befe345253d2ff0e)**
covers the same ground on video, scene by scene in
[`docs/demo-ui.md`](docs/demo-ui.md). It includes three real terminal scenes —
the live 402 challenge, the predicate rejecting the false positive, and the
buyer's own payment — alongside the registry, the ledger, and the rejected tab.
The transcripts those scenes were rendered from are committed in
[`docs/demo/`](docs/demo), so every line can be checked against the code.

---

## The problem

Stellar's 2026 was about payments: by the organizers' own accounting, roughly
**$18.5B** of monthly payment volume and **$5B+** in tokenized real-world assets.
x402 put a price on any HTTP endpoint so machines could pay for them.

That created a gap nobody filled. Every project in this ecosystem built x402
*plumbing* — facilitators, SDKs, middleware, spend limits. All of it answers *how
to pay*. None of it answers *what to pay for*.

An agent therefore has a wallet and no map:

- **No directory.** No list of endpoints that accept x402, so there is nothing to
  choose between.
- **No price signal.** Two sellers can charge wildly different amounts for the
  same data, and nothing compares them.
- **No proof.** A seller cannot show a customer, an investor, or an auditor that
  anyone is paying them. An agent cannot check whether a seller is real before
  spending.

Waypoint addresses exactly those three, and refuses to make up the parts it cannot
observe.

---

## Evidence

Every claim below is checkable in under a minute. Nothing here is a mock.

**A real x402 purchase, made by this repository.** `apps/buyer` found
`https://demo.rail402.dev/weather?city=Istanbul` through the registry, paid it over
x402, and received the data:

```
challenge  HTTP 402 · scheme=exact · stellar:testnet · amount=10000 base units · payTo=GBSVTVRQ…
payment    fee635872ee0f1558e7ed84dc0d4641fa16a586d79bc4dd7679651322a3db2c2
payer      GAH5F3I565PTXBAZXMBNUWXWAGGPLXPPL3NPI2XP3FN25P6AUF3D462S
result     HTTP 200 → {"city":"Istanbul","temperature":21,"conditions":"sunny"}
```

**The same payment, found independently from the chain.** Running
`npm run ingest` afterwards attributes it with no cooperation from the seller:

```
/v1/settlements → fee635872ee0…  0.001 USDC  seller=rail402-weather  from=GAH5F3I5…
```

That closes the loop: **probe → verify → pay → attribute**, with the payer in the
ledger being us. It is also one of four distinct payers that seller has served
(`GA4QAMFR…`, `GDEBGLEH…`, `GCOXKC7T…`), so this is not a self-dealing artefact.

**A transaction that is not a payment, and the repo says so.** Testnet
`f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303` is fee-bumped by
a live facilitator's *published* signer, so a fee-account filter counts it. Its
inner operation invokes `current_seed` on a contract that is not a token. Waypoint
records it as rejected, and the test suite keeps it that way.

**A catalog is not a registry.** Rail402's Bazaar listed 7 testnet resources; one
repeated an endpoint already tracked (same host and path, different query string),
so 6 candidates remained. Probing those six — one run, 2026-12-15 — produced
**1 verified, 4 pending, 1 unreachable**:

| Outcome | Detail |
|---|---|
| 1 verified | `try-cli-jukj.onrender.com/fortune` — the only catalog entry that answered `402` |
| 4 pending | four MCP endpoints. `initialize`, `tools/list` **and** `tools/call` all return `200`; they are advertised as x402 resources but are **not gated at all** |
| 1 unreachable | a Render free-tier instance that did not wake inside the probe timeout |

Those two last rows are the same failure wearing different clothes: a Render
instance that is asleep times out, and one that has woken by the next run returns
`404` for the advertised path. Expect entries to move between `pending` and
`unreachable` across runs; the probe records what each attempt actually saw.

The two hand-added sellers (`demo.rail402.dev/weather?city=Istanbul`,
`paid-price-api.vercel.app/price/xlm`) were verified the same way. In total:
**eight candidates, three verified sellers.**

---

## The hard part: attribution

This is where the engineering is. A settlement on Stellar is not labelled as one.
It arrives as an ordinary Soroban token transfer inside a fee-bump transaction, and
it is just as easy to attribute **wrongly** as to miss it.

The protocol flow first, so it is clear how little Waypoint takes part in it:

```mermaid
sequenceDiagram
  autonumber
  participant A as Agent
  participant S as Seller
  participant F as Facilitator
  participant N as Stellar
  participant W as Waypoint

  A->>S: GET /resource
  S-->>A: 402 + PAYMENT-REQUIRED (exact, payTo, amount)
  A->>A: sign a Soroban auth entry for a SEP-41 transfer
  A->>S: retry with PAYMENT-SIGNATURE
  S->>F: /verify, then /settle
  F->>N: rebuild the transaction, add its fee, submit
  N-->>F: confirmed
  F-->>S: settlement response
  S-->>A: 200 + the data
  Note over W,N: later, with no cooperation from the seller
  W->>N: read the signer's transactions
  W->>W: predicate: signer AND success AND transfer on an allowlisted token
```

Waypoint is not in the payment path at all. It reads the chain afterwards, which is
why a seller integrates nothing — no SDK, no webhook, no way to inflate its own
numbers — and why the ledger can disagree with a seller's own claims.

### The rule

A transaction counts as an x402 settlement only when all three hold:

```
1.  a known facilitator signer submitted it
      fee-bump   → the fee account is a published signer
      otherwise  → the transaction source is a published signer

2.  the transaction succeeded

3.  one of its operations invokes `transfer`
      on an allowlisted SEP-41 token contract
      with arguments matching (from: Address, to: Address, amount: i128)
```

Signers are **never hardcoded**. Each facilitator publishes the accounts it settles
from at `GET /supported`, and they are read at runtime, so a facilitator rotating
channel accounts is picked up without a code change. If no facilitator answers,
nothing is attributed and the ledger says so.

### Why clause 3 exists

Clause 1 alone over-counts, and this is the trap the project is named after.

A live facilitator's fee account also sponsors unrelated applications. The
transaction below is fee-bumped by the OpenZeppelin facilitator's *published*
signer, and it is **not** a payment:

```
tx     f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303   (testnet)
fee    GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN   ← published signer
inner  invoke_host_function → InvokeContract, function `current_seed`
```

`current_seed`, not `transfer`, on a contract that is not a token. A fee-account
filter records a payment that never happened.

That transaction is committed as a fixture and asserted in the suite. Every
rejection the predicate makes is also **stored and shown in the UI** — the filter
is meant to be auditable, not trusted.

The committed snapshot holds 25 rejections (20 `inner_op_not_transfer`, 4
`no_invoke_contract`, 1 `not_sep41_contract`) next to 7 settlements. The live
index is larger and moves with how many signers an ingest samples, so it is not
quoted here beyond one dated measurement — on **2026-12-15** it held **118**
rejections (69 `inner_op_not_transfer`, 27 `not_sep41_contract`, 22
`no_invoke_contract`), **41 of which were the same `current_seed` heartbeat**.
`GET /health` reports the current counts rather than this file claiming a number
that drifts.

That ratio is the argument in one line: of the transactions a facilitator's
signers touched, a third were not payments at all, and a fee-account filter would
have booked every one of them.

### Four traps, and one thing the platform cannot tell you

Attribution survives on details. These four cost real debugging time; all of them
are recorded in [`docs/api-notes.md`](docs/api-notes.md) and pinned by tests.

| Trap | Reality |
|---|---|
| `stellar:mainnet` | x402's network id for mainnet is **`stellar:pubnet`**. Looking up the wrong key finds no signers and looks like a dead facilitator. |
| Signers keyed per network | Rail402 publishes 26 signers under a single **`stellar:*`** wildcard. An exact-key lookup rejects a working facilitator. |
| `asset_balance_changes` looks like the answer | It reports *SAC side effects*, and one operation returned **two** entries in opposite directions. The invoked function and its arguments are the only reliable signal. |
| `closedAt` | `getEvents` returns **`ledgerClosedAt`**. The wrong field yields `undefined` timestamps rather than an error. |

And one limit that is not a documentation bug: Horizon exposes **no Soroban
authorization tree**, so Waypoint verifies *what was invoked*, never *who signed
it*. Stated plainly rather than implied.

---

## Architecture

Two workers write one database. One service reads it, and two surfaces consume
that service. Nothing else is shared, and the attribution rule exists in exactly
one place.

```mermaid
flowchart LR
  subgraph chain["Stellar testnet"]
    horizon["Horizon<br/>transaction history"]
    rpc["Soroban RPC<br/>contract events"]
    sellers["x402 sellers<br/>HTTP endpoints"]
  end

  subgraph container["one container: supervise.mjs"]
    ingest["ingest"]
    probe["probe"]
  end

  db[("waypoint.db<br/>node:sqlite")]

  subgraph readpath["read path"]
    api["API<br/>node:http /v1/*"]
    web["web UI<br/>static bundle"]
    mcp["MCP server<br/>stdio"]
  end

  horizon --> ingest
  rpc -.->|"events mode"| ingest
  probe -->|"GET, expects 402"| sellers
  ingest --> db
  probe --> db
  db -->|"read-only"| api
  api -->|"/v1/*"| web
  api --> mcp
```

| Package | Responsibility | Why it is separate |
|---|---|---|
| `packages/core` | The attribution predicate, facilitator signer discovery, wire types. **The only place that decides whether a transaction is a payment.** | Deterministic, no I/O, no database. It can be tested against recorded fixtures without a network. |
| `apps/api` | Read API over SQLite, plus the `ingest` and `probe` workers as scripts. | The serving path is read-only. Only the workers write. |
| `apps/mcp` | Three tools over stdio: `list_sellers`, `search_sellers`, `get_seller_trust`. | Agent-facing. Returns evidence and caveats, never a score. |
| `apps/buyer` | Pays a seller over x402 using the reference client. | Proves the "then pay it" half instead of asserting it. |
| `apps/web` | Registry, ledger and docs UI. | Static bundle. Consumes the same wire types as the MCP server. |
| `fixtures/` | Recorded chain data. Every file carries `_source` and `_recordedAt`. | Claims must be re-checkable against the chain, so the evidence ships with the code. |

### Decisions worth defending

**No framework, no ORM, no bundler for the server.** The read API is six routes
over `node:http` with `node:sqlite`, both built into Node 24. `npm install` then
`npm run dev` is the whole setup, which is what "a judge will clone and run it"
actually requires. Express would add a dependency to serve six GETs.

**Status is computed at read time, not stored.** A seller decays
`verified → stale → unreachable` based on how long ago it last answered. If that
value were written when the probe ran, a stopped worker would leave the API
reporting `verified` for a seller that had been dead for days. The decay is
derived from probe history on every read, so it happens whether or not anything is
running.

**A failed probe never erases a good one.** Uptime is computed from every recorded
attempt, and the last known price survives a blip. A temporary failure does not
delist a working seller or wipe its terms.

**Unlisted candidates stay visible to the probe and invisible to the registry.**
Eight candidates exist; three payout addresses are listed. The rest are recorded
with the reason they failed, because "why isn't this listed" is a real question
and deleting the answer would be a form of lying. Two further rules keep the
count honest: a catalog import never overrides a hand-verified entry for the same
resource, and two entries that resolve to the same payout address collapse into
one listing — otherwise one seller would occupy two cards.

**One predicate, tested against reality.** `attributeTransaction` is a pure
function over an observed transaction. Its fixtures are real chain data, including
the false positive above, so a regression shows up as a failing test rather than a
wrong number.

---

## Run it

Requires **Node ≥ 22.18**. The source runs through Node's native TypeScript
type-stripping, so there is no build step for anything except the web bundle, and
no package manager beyond npm.

```bash
npm install
npm run dev          # API on :8787, UI on :3000, pointed at each other
npm run verify       # typecheck all five packages + 94 tests
```

A fresh clone has an **empty index**, so the UI shows its honest empty states. Fill
it in this order — probe first, then ingest:

```bash
npm run probe  --workspace @waypoint/api   # verify apps/api/candidates.json
npm run ingest --workspace @waypoint/api   # attribute settlements from chain

npm run dev -- --worker                    # API + UI + a probing worker
```

The order matters: `ingest` links each settlement to a seller **by payout
address**, so the sellers must exist first. Running it the other way still stores
real settlements, but they stay `unattributed` until the next ingest run.

One facilitator requires a bearer token to read `/supported`; the other publishes
it publicly. Without a token, `ingest` **skips that facilitator**, names the
missing variable, and continues with the public one — so a fresh clone still
attributes real settlements. Testnet keys are free and need no authentication:

```bash
# GET, not POST: POST to this path returns a bare 401 (verified 2026-12-15)
curl https://channels.openzeppelin.com/testnet/gen
```

Copy `.env.example` to `.env` and set `X402_FACILITATOR_TESTNET_API_KEY` to
include it. With the key the index is larger — most of the 25 rejections in the
committed snapshot come from that facilitator's signers. `ingest` exits
non-zero only when **no** facilitator could be queried at all, because then
nothing can be attributed and exiting loudly beats reporting an empty success.

Nothing in the test suite touches the network — every test uses a stub fetch, an
in-memory SQLite database, or an ephemeral local HTTP server — so `npm test` is
safe to run offline and in CI.

---

## Deploy

Two parts, because they have opposite requirements. The UI is a static bundle and
belongs on a CDN. The API is a long-lived process with a writable database, so it
needs a machine with a disk.

```
Browser ──► Vercel (static bundle + /v1 proxy) ──► Railway (API + volume)
```

The browser only ever calls its own origin. `vercel.json` forwards `/v1/*` and
`/health` to the API, so there is no cross-origin request and no CORS to get
wrong. The rewrites are listed **before** the SPA catch-all — otherwise
`/((?!assets/).*)` would swallow `/v1` and answer it with `index.html`.

### The UI (Vercel)

Import the repository, leave **Root Directory** at the root, change nothing. The
build emits to both `apps/web/dist` and the repository root's `dist`, so the
deployment works whichever root Vercel resolves.

Then point `/v1` at your API: replace the placeholder host in
[`vercel.json`](vercel.json) (and [`apps/web/vercel.json`](apps/web/vercel.json))
with your Railway domain and redeploy.

### The API (Railway)

Railway connects to GitHub directly — **New Project → Deploy from a GitHub repo →
`zynorr/waypoint`** — builds the [`Dockerfile`](Dockerfile), and redeploys on every
push. No token to create and no CLI required.

Three things the repository cannot configure for you, all in the dashboard:

1. **Volume.** Service → **New Volume**, mount path **`/data`**. Without it the
   index is written to the container filesystem and disappears on every redeploy.
   Volumes are attached at runtime only, and mounted read/write as root.
2. **Variables.** `DATABASE_URL=file:/data/waypoint.db` (the Dockerfile sets it,
   but spelling it out survives Dockerfile edits) and `STELLAR_NETWORK=testnet`.
   Optional: `X402_FACILITATOR_TESTNET_API_KEY`, `PROBE_INTERVAL_SECONDS`,
   `INGEST_INTERVAL_SECONDS`.
3. **Settings → Networking → Generate Domain.** That hostname goes into
   `vercel.json`.

[`railway.toml`](railway.toml) carries what would otherwise be dashboard-only:
the Dockerfile path, a `/health` check, `restartPolicyType = "ALWAYS"` — a stopped
container freezes the index, which is worse than a down site — and a 20-second
drain so SQLite closes cleanly on redeploy. Railway marks config-as-code
deprecated in favour of Infrastructure as Code; this file keeps working until
2027-01-01, and every value in it has a dashboard equivalent.

**One replica, one region, on purpose.** All three processes share one SQLite
file, and SQLite allows a single writer. A second replica would give you two
writers and two divergent indexes.

The image runs three processes
([`apps/api/scripts/supervise.mjs`](apps/api/scripts/supervise.mjs)):

| Process | Cadence | Job |
|---|---|---|
| `api` | always on | serve `/v1/*` from `waypoint.db` |
| `probe` | every `PROBE_INTERVAL_SECONDS` (300) | re-verify sellers, accumulate uptime, decay status |
| `ingest` | every `INGEST_INTERVAL_SECONDS` (900) | attribute new settlements, link them to sellers |

### Checking that it is actually running

`GET /health` answers the question the uptime check cannot: **are the writers
alive, or is this a healthy-looking API serving a frozen index?** (Counts below are
one measurement; they move with probe and ingest cadence.)

```json
{
  "ok": true,
  "network": "stellar:testnet",
  "index": { "settlements": 12, "rejected": 118, "sellers": 3 },
  "workers": {
    "supervisor": { "lastBeatAt": "…", "ageSeconds": 12, "running": true },
    "probe":      { "lastBeatAt": "…", "ageSeconds": 41, "running": true },
    "ingest":     { "lastBeatAt": "…", "ageSeconds": 380, "running": true }
  },
  "workersRunning": true
}
```

`ok` only means the read path answers. Each writer records when it last ran, and
`running` is `null` — not `false` — when it has never run at all, because "never"
and "stopped" are different failures. `workersRunning` requires the supervisor and
the probe to both be fresh.

**If `workersRunning` is false but `ok` is true, the container is not running
`supervise.mjs`.** That is what a start-command override looks like: Railway (and
any platform with a "start command" field) will run *that* instead of the image's
`CMD`, so only the HTTP server starts. Leave the start command empty, or set it to
`npm start`.

`npm start` is the supervisor in **both** `package.json` files, so it means "the
whole service" whether the service root is the repository root or `apps/api`. That
matters: `apps/api`'s start script used to run `src/server.ts` alone, which is how
a deployment ended up serving a healthy API over a frozen index. Server-only is
still available as `npm run serve`.

### A public domain is required

`railway.internal` only resolves inside Railway. Vercel is not inside Railway, so
the proxy in `vercel.json` needs the service's **public** domain: Settings →
Networking → Generate Domain. Without it, `/v1` cannot be reached and the UI stays
on the recorded snapshot — silently and by design.

### How the UI decides what to show

The data source is resolved **at runtime, not at build** — one bundle serves both
cases, and the footer always names the one in use:

| Situation | What happens |
|---|---|
| `/v1` answers JSON | **Live index** — the deployment is reading the API |
| `/v1` answers `index.html` (no proxy) | falls back to the **recorded snapshot** |
| API returns 5xx or times out (2.5 s) | falls back to the **recorded snapshot** |
| `?mock=1` / `VITE_USE_MOCK=1` | **invented records**, behind a banner |

The probe validates a **JSON body**, not a status code. A static host answers any
unknown path with `index.html` and a 200, so a status check would confidently
declare the site "live" and then fail on the first real request.

This is why the site never shows error panels when the API is down: it degrades to
data that is real but older, and says so. Verified by killing the API behind a
proxy — the footer reverts, the pages keep working, console stays clean.

`VITE_API_URL` still exists for the cases where you *want* a direct, cross-origin
API (the dev stack sets it); in that mode failures surface instead of falling back,
because a developer who set it needs to see them.

---

## Testing

```
94 tests    core 39 · api 38 · mcp 7 · web 10
5 projects  core, api, mcp, web, buyer — all typechecked by `npm run verify`
```

| Suite | What it pins down |
|---|---|
| `test:core` | The predicate: the recorded false positive, single-signer fallback, argument-shape rejection, `stellar:pubnet` and `stellar:*` signer keys, amount round-trips, and that one payout address collapses to one registry listing. |
| `test:api` | The six routes, `/health`'s worker report, probe parsing (header and body challenges), read-time status decay against aged history, integer volume sums, keyset pagination, and the rejected table's one-row-per-transaction key including the rebuild of a legacy table. |
| `test:mcp` | Tool output shape, trust evidence, and that an API failure becomes a reported error rather than a crash. |
| `test:web` | Money formatting, Stellar Expert URLs, that no mock record implies a check the predicate cannot perform, and that data-source resolution falls back to the snapshot instead of throwing. |

CI runs on every push (`.github/workflows/verify.yml`) with two jobs. `verify`
installs, typechecks and tests. `honesty` fails the build if a fixture loses its
`_source`, if a mock record is unmarked, if the test asserting the false positive
disappears, or if a `.env` or payer key is ever tracked.

---

## Limitations

Stated here rather than discovered by a reader:

- **Attribution requires a facilitator that publishes its signers.** A seller
  settling through an unlisted facilitator is not counted.
- **`ingest` samples a facilitator's signers, it does not sweep them all.**
  `--signers` controls how many are visited (default 8 of 26 for Rail402), and
  `--max-tx` caps transactions per run. A settlement submitted by an unvisited
  channel account is missed. Raise both for a fuller index; neither changes the
  predicate, only how much of the chain is looked at.
- **We verify what was invoked, not who authorised it.** Horizon exposes no
  Soroban authorization tree, so there is no check for a signed auth entry and no
  reason code that claims to have performed one. Closing that gap needs an RPC
  verifier that decodes the transaction meta.
- **The registry only lists what could be reached and probed.** Three sellers,
  three payout addresses, from eight candidates. It is not exhaustive and does not
  claim to be.
- **The probe issues `GET` only.** The four MCP endpoints in the Bazaar answer
  `200` to every call and are not x402-gated, so they stay `pending`. A future
  list that genuinely gates `tools/call` would need a POST probe and each tool's
  argument schema, not a guess.
- **Settlements join to sellers by payout address.** Unmatched payments are stored
  with `sellerId: null` and rendered `unattributed` — a real and common outcome,
  not an error.
- **Testnet only, so far.** The committed snapshot holds 7 settlements and 25
  rejections. The live index is larger and moves: a run with the facilitator key
  samples more signers and finds more of everything — on 2026-12-15 it held 12
  settlements and 118 rejections, 41 of them the `current_seed` heartbeat. Without
  the key only the public facilitator is read, so both counts are smaller. `/health`
  is the source of truth for the current numbers. The mainnet path exists in the
  code (`--network mainnet`) but has not been run here.
- **MPP sessions are out of scope.** This indexes x402 only.

---

## Also in this repository

| Path | What it is |
|---|---|
| [`docs/api-notes.md`](docs/api-notes.md) | Verified API behaviour: event retention, fields that return something other than what they are named, and the traps that cost real debugging time. |
| [`docs/demo-ui.md`](docs/demo-ui.md) | The narrated walkthrough scene by scene, plus what the recording deliberately does not claim. |
| [`docs/demo/`](docs/demo) | Demo script, recorder, and the terminal transcripts the video was cut from. |
| [`docs/logo.svg`](docs/logo.svg) | The logo, as vector source. `docs/logo.png` and the deployment's `logo.png` are renders of it (headless Chrome, 1024px and 512px), so the browser tab, the README and any avatar use one mark. |
| [`fixtures/`](fixtures) | Recorded chain data. Every file carries `_source` and `_recordedAt` and can be re-fetched. |
| [`AGENTS.md`](AGENTS.md) | Conventions, including the non-negotiables: no invented data, the false positive stays rejected, signers are never hardcoded. |

---

## License

MIT — see [LICENSE](LICENSE).



