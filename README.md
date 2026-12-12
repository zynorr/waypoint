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

## Quick start

Requires **Node ≥ 22.18** (uses native TypeScript type-stripping, no build step). Uses npm workspaces deliberately — no extra package manager to install.

```bash
npm install
npm run typecheck
npm test
```

Run only the core tests:

```bash
npm run test:core
```

Copy `.env.example` to `.env` before running anything that talks to a network. Testnet facilitator keys are free and need no authentication:

```bash
curl -X POST https://channels.openzeppelin.com/testnet/gen
```

---

## Layout

```
waypoint/
├── packages/core/            attribution predicate, signer discovery, wire types
│   ├── src/attribution.ts    ← the rule lives here
│   ├── src/signers.ts        ← who is allowed to settle
│   ├── src/types.ts          ← contract shared with the UI and the MCP server
│   └── test/                 node:test, fixtures loaded from the repo root
├── fixtures/                 recorded chain data, dated and sourced
├── UI-PROMPT.md              the front-end build brief
├── IDEA-VALIDATION.md        why this project and not the alternatives
└── HACKATHON.md              the hackathon brief
```

Fixtures are **recorded, not invented**. Each carries `_source` and `_recordedAt` so any claim in this repo can be re-checked against the chain.

---

## Limitations

- Attribution requires a facilitator that publishes its signers. A seller settling through an unlisted facilitator will not be counted.
- The registry only contains endpoints Waypoint could actually reach and probe. It is not exhaustive and does not claim to be.
- We verify **what was invoked**, not **who authorised it**: Horizon does not expose the Soroban authorization tree, so `no_auth_entry` is reserved for a future RPC-based verifier and is not emitted today.
- Attribution joins a settlement to a registry seller by payout address. Unmatched settlements are stored with `sellerId: null` and rendered as `unattributed` — that is a real, common outcome, not an error.
- Testnet x402 volume is small. The numbers are real, and they are early.

---

## License

MIT.
