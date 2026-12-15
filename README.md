# Waypoint

**Agents can pay. They can't shop.**

x402 lets an AI agent pay for an HTTP API, per request, settled on Stellar. It works. But an agent with a funded wallet is still blind: there is no directory of which APIs accept payment, no way to compare their prices, no way to know whether a seller is real — and no way for a seller to prove that anyone is actually paying them.

Every team in this ecosystem built x402 *plumbing*: facilitators, SDKs, middleware, spend limits. All of it answers *how to pay*. None of it answers *what to pay for*.

Waypoint builds the market:

1. **Registry** — a seller is listed only after Waypoint probed its endpoint and received a genuine `402 Payment Required` with a valid challenge. Trust is earned by a machine, not claimed by a human.
2. **Settlement ledger** — real x402 payments, attributed from the chain. **Sellers integrate nothing.**
3. **Consumption** — a JSON API and an MCP server, so an agent can find a payable endpoint and pay it in one loop.

> Built for **Stellar Hacks: Full Orbit**. Read from Stellar testnet and mainnet.

---

## The interesting part: attribution

x402 settlements on Stellar look, at first glance, like ordinary token transfers. They are not impossible to attribute — they are just easy to attribute *wrongly*.

**The rule.** A transaction is an x402 settlement when all three hold:

```
1.  a known facilitator signer submitted it
      fee_bump  → the fee account is a published signer
      otherwise → the transaction source is a published signer

2.  the transaction succeeded

3.  one operation invokes `transfer`
      on an allowlisted SEP-41 token contract
      with arguments matching (from: Address, to: Address, amount: i128)
```

Facilitator signers are **not hardcoded**. Each facilitator publishes them at `/supported`, and they are fetched at runtime — so a facilitator adding or rotating channel accounts is picked up automatically.

**The trap.** Clause 1 alone over-counts. A live facilitator's fee account also sponsors unrelated applications. This transaction is fee-bumped by the published OpenZeppelin signer and is **not** a payment:

```
tx      f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303  (testnet)
fee     GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN  ← published signer
inner   invoke_host_function → InvokeContract, function `current_seed`
```

`current_seed`, not `transfer`. And the contract it calls is not a token. An indexer filtering on the fee account alone invents a payment that never happened.

That case is committed as a fixture (`fixtures/current-seed-false-positive.json`) and asserted in the test suite, so the predicate can never regress into counting it. Every rejection the predicate makes is stored and surfaced in the UI — the filter is meant to be audit-able, not trusted.

---

## Status

Honest snapshot. Nothing below is marked done unless it runs.

| Piece | State |
|---|---|
| Attribution predicate (`@waypoint/core`) | **Done.** Unit-tested, including the recorded false positive and single-signer fallback. |
| Facilitator signer discovery | **Done.** Reads `/supported` under x402's own network ids (`stellar:pubnet` on mainnet), keeps partial results, refuses empty or malformed signers. |
| Wire types shared with the UI and MCP | **Done.** `packages/core/src/types.ts`. |
| Ledger scanner (`apps/api/scripts/ingest.ts`) | **Done.** Reads the chain, stores settlements and rejects. |
| Read API (`apps/api`) | **Done.** Six routes, `node:http` + `node:sqlite`, no dependencies. |
| Probe worker (`apps/api/scripts/probe.ts`) | **Done.** Lists a seller only after a real 402 with a usable challenge. Candidate list is empty because no verified public endpoint is known. |
| MCP server (`apps/mcp`) | **Done.** Three tools over stdio: `list_sellers`, `search_sellers`, `get_seller_trust`. |
| Web UI (`apps/web`) | **Done.** Vite + React against the same wire types. |

MPP sessions are **out of scope** for now. x402 only.

---

## Evidence

Every claim below is checkable in under a minute. Nothing here is a mock.

**A real x402 purchase, made by this repo.** `apps/buyer` found `https://demo.rail402.dev/weather?city=Istanbul`
through the registry, paid it over x402, and received data:

```
challenge : HTTP 402 · scheme=exact · stellar:testnet · amount=10000 · payTo=GBSVTVRQ…
payment   : fee635872ee0f1558e7ed84dc0d4641fa16a586d79bc4dd7679651322a3db2c2
payer     : GAH5F3I565PTXBAZXMBNUWXWAGGPLXPPL3NPI2XP3FN25P6AUF3D462S
result    : HTTP 200 → {"city":"Istanbul","temperature":21,"conditions":"sunny"}
```

**The same transaction, found independently from the chain.** Running `npm run ingest` afterwards
attributes it without any cooperation from the seller:

```
/v1/settlements → fee635872ee0…  0.001 USDC  seller=rail402-weather  from=GAH5F3I5…
```

That is the loop closed: probe → verify → pay → attribute, with the payer in the ledger being us.
It is also the **4th distinct payer** that seller has served (`GA4QAMFR…`, `GDEBGLEH…`), so this is
not a self-dealing artefact.

**A transaction that is not a payment, and we say so.** Testnet
`f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303` is fee-bumped by a live
facilitator's published signer, so a naive fee-account filter counts it. Its inner operation invokes
`current_seed` on a non-token contract. Waypoint records it as rejected, and
`fixtures/current-seed-false-positive.json` plus a test keep it that way.

**A catalog is not a registry.** Rail402's Bazaar listed 7 testnet resources on 2026-12-12. Probing
them produced **1 verified, 4 pending, 2 unreachable**. The four MCP endpoints are the sharpest part:
they answer `200` to `initialize`, `tools/list` **and** `tools/call` with valid arguments — they are
advertised as x402 resources but are not gated at all, so there is no payment challenge to find.
`apps/api/candidates.json` keeps every candidate; only the one that answered `402` is listed.

**Signers come from the facilitator, never from us.** `GET /supported` on
`https://testnet.rail402.dev` publishes 26 accounts under a `stellar:*` wildcard; the OpenZeppelin
facilitator publishes one under `stellar:testnet` and requires a key. Both are read at runtime.

Requires **Node ≥ 22.18** (uses native TypeScript type-stripping, no build step). Uses npm workspaces deliberately — no extra package manager to install.

```bash
npm install
npm run dev        # API on :8787 and the UI on :3000, pointed at each other
npm run verify     # typecheck all four packages + 70 tests
```

`npm run dev` starts the read API and the web UI together in live mode. The index
starts empty, so the UI shows its honest empty states until you fill it:

```bash
npm run ingest --workspace @waypoint/api   # attribute settlements from chain
npm run probe  --workspace @waypoint/api   # verify the endpoints in apps/api/candidates.json
```

Add `--worker` to keep probing while you develop, so sellers do not decay to
`stale` while you watch:

```bash
npm run dev -- --worker
```

Run only one package's checks:

```bash
npm run test:core    # attribution predicate
npm run test:api     # routes, probe, ingest-adjacent queries
npm run test:mcp     # MCP tool behaviour
npm run test:web     # formatting and mock-data guards
```

Copy `.env.example` to `.env` before running anything that talks to a network. Testnet facilitator keys are free and need no authentication:

```bash
curl -X POST https://channels.openzeppelin.com/testnet/gen
```

---

## Deploy

`vercel.json` at the repository root makes this importable without touching any
settings — leave **Root Directory** at the repository root and let the config do
the work:

```
installCommand   npm ci
buildCommand     npm run build --workspace @waypoint/web
outputDirectory  apps/web/dist
rewrites         /* -> /index.html   (the app routes client-side)
```

**Import it and deploy. No environment variables are required.** With none set,
the app runs in preview mode: every screen renders from
`apps/web/src/lib/mock-data.ts` behind an unmissable `Development data — not real
settlements` banner. That is deliberate for a shareable link — an empty registry
showing error states would misrepresent a working product as a broken one.

To point a deployment at a live index instead, set these as **build-time** env
vars (Vite inlines `VITE_*` during the build, so changing them requires a
redeploy):

| Variable | Effect |
|---|---|
| `VITE_API_URL` | Absolute URL of a running read API. Setting it disables preview mode. |
| `VITE_USE_MOCK` | `1` forces preview mode, `0` requires the API. |
| `VITE_WAYPOINT_PAYER` | Address marked `OURS` in the ledger. |

### Why the API is not deployed here

The web app is a static bundle and deploys anywhere. The read API is not:

- it is a long-lived `node:http` process, and Vercel functions are per-request
- it keeps state in `node:sqlite`, and the serverless filesystem is read-only
  apart from `/tmp`
- `apps/api` also runs the ingest and probe workers, which need a scheduler

So this deployment is the **UI only**. To show real settlements, run the API
somewhere with a disk (`npm start --workspace @waypoint/api`), fill it with
`ingest` and `probe`, and point `VITE_API_URL` at it. That is a smaller lie than
pretending a stateless function can host a ledger.

---

## Layout

```
waypoint/
├── packages/core/            attribution predicate, signer discovery, wire types
│   ├── src/attribution.ts    ← the rule lives here
│   ├── src/signers.ts        ← who is allowed to settle
│   ├── src/types.ts          ← contract shared by the UI and the MCP server
│   └── test/                 node:test, fixtures loaded from the repo root
├── apps/
│   ├── api/                  read API, plus the ingest and probe workers
│   ├── mcp/                  stdio MCP server: list, search, trust
│   ├── buyer/                pays a seller, so the payment claim has a hash
│   └── web/                  registry, ledger and docs UI
├── fixtures/                 recorded chain data, dated and sourced
├── docs/api-notes.md         verified API behaviour, including the traps
└── .github/workflows/        CI: typecheck, tests, no fabricated data
```

Fixtures are **recorded, not invented**. Each carries `_source` and `_recordedAt` so any claim in this repo can be re-checked against the chain.

---

## Limitations

- Attribution requires a facilitator that publishes its signers. A seller settling through an unlisted facilitator will not be counted.
- The registry only contains endpoints Waypoint could actually reach and probe. It is not exhaustive and does not claim to be.
- We verify **what was invoked**, not **who authorised it**: Horizon does not expose the Soroban authorization tree, so `no_auth_entry` is reserved for a future RPC-based verifier and is not emitted today.
- Attribution joins a settlement to a registry seller by payout address. Unmatched settlements are stored with `sellerId: null` and rendered as `unattributed` — that is a real, common outcome, not an error.
- Testnet x402 volume is small. The numbers are real, and they are early.
- The probe issues `GET` only. Bazaar-listed MCP endpoints answer `200` to
  `initialize`, `tools/list` and `tools/call` and are not x402-gated at all, so
  they stay `pending` — there is no challenge for a probe to find.

---

## License

MIT.
