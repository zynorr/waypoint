# Idea Validation — Stellar Hacks: Full Orbit

> Research + on-chain verification performed 2026-12-11. Raw evidence in `./_research/`.
> Companion to `./HACKATHON.md`.

## Verdict

**Build: `Waypoint` — the discovery + settlement-attribution layer for machine commerce on Stellar.**

One sentence: **x402 lets agents pay for APIs, but nothing tells an agent *which* APIs to pay for, what they cost, or whether the seller is real — and nothing proves a seller is actually getting paid. Waypoint is the missing market function: a probe-verified registry of payable endpoints on Stellar, joined to a settlement ledger built on a deterministic attribution method that nobody else has published.**

Why this and not something more novel-sounding: it is *the one gap the organizers explicitly named* ("Public trackers don't cover x402 and MPP payments on Stellar yet"), it returns **0 results** on GitHub, and I have already **proven on-chain** that it is technically possible — which almost nobody attempting it will realize.

---

## Evidence I verified on-chain (not speculation)

### 1. The x402 facilitator publishes its signer addresses — machine-readable

```
GET https://channels.openzeppelin.com/x402/testnet/supported
→ {"kinds":[{"extra":{"areFeesSponsored":true},"network":"stellar:testnet",
             "scheme":"exact","x402Version":2}],
   "signers":{"stellar:testnet":["GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN"]}}
```

A testnet API key is obtainable with **no auth** (`GET /testnet/gen` → `201`). Mainnet requires GitHub OAuth.
`GET /x402/testnet` → `{"availableEndpoints":["/verify","/settle","/supported"],"message":"OpenZeppelin Relayer X402 Facilitator Plugin"}`

This is the key that unlocks network-wide attribution *without asking anyone to integrate*.

### 2. A real settlement's structure — confirmed by inspecting the chain

Testnet tx `f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303` (ledger 6,192,760):

| Field | Value |
|---|---|
| `source_account` | `GDTWXUDL…` (channel account) |
| `fee_account` | `GCNJB6V5…` — **exactly the address `/supported` publishes** |
| `fee_bump_transaction` | present |
| `inner_transaction.hash` | `56cccc58…` (distinct) |
| `fee_charged` / `max_fee` | 4678 / 9707 |

This matches `stellar/x402-stellar`'s documented production topology: **19 channel accounts + 1 fee-bump signer**, round-robin, channel accounts created with sponsored reserves. Single-signer fallback mode exists when channel secrets aren't set.

### 3. The naive filter is wrong — and I can prove it

That same transaction's operation is **not** a token transfer:

```
type = invoke_host_function
fn   = HostFunctionTypeInvokeContract
params include: "current_seed"
```

So the facilitator's fee account is **also used to sponsor unrelated applications**. Any implementation that filters on `fee_account ∈ signers` alone will over-count. The correct signature is conjunctive:

> **`(fee_account ∈ signers)` OR (`source_account ∈ signers` AND NOT fee_bump)** — single-signer fallback mode
> **AND** the inner operation is `invoke_host_function` targeting a **SEP-41 token contract**, function `transfer`, carrying a Soroban auth entry.

**This is the single most valuable artifact of this research.** It is the difference between a dashboard full of lies and one that is defensible under a judge's "can you confirm this?" question — which is literally 30 points of the rubric.

### 4. Volume reality (honest sizing)

| Network | Observation |
|---|---|
| Testnet | USDC SAC `CBIELTK6…`: **200** transfer events per ~2,000 ledgers (~2.8h); paginates cleanly via cursor. Organic x402 traffic appears **very thin** — the observed facilitator activity was a **10-minute heartbeat**, 10 txs at exact 600s intervals rotating channel accounts, all calling `current_seed`. |
| Mainnet | USDC SAC `CCW67TSZ…`: 100 events / 2,000 ledgers. Of 8 sampled transfer txs, **3 were fee-bumped** — incl. `GAUA7XL5K5…` appearing as fee account across **two different channel sources**, the facilitator fingerprint. Mainnet RPC `mainnet.sorobanrpc.com` healthy at ledger 65,939,311. |

**Conclusion: do not build a numbers-only dashboard.** Testnet volume cannot carry a demo. The registry (content) must be the product; the settlement ledger is the proof layer.

---

## Rejected candidates — and why

Each of these was a serious contender until prior art was found. Recorded so I don't re-litigate them.

| Candidate | Prior art found | Verdict |
|---|---|---|
| Agent wallet with spending limits | `gongback-lab/rein` (per-payment/day/merchant limits + escalation), `seois011011-hue/stellar-agent-guard`, `vegaforge/tollway` | **Killed** — occupied 3× |
| x402 middleware / paid-endpoint proxy | `quencymoriel1/Stellar-Modular-Developer`, `sorocharge/sorocharge-core`, `winsznx/routedock` | **Killed** — commodity |
| x402/MPP conformance testing | `wasit-labs/wasit` (12★, Dec 8) | **Killed** |
| Verifiable payment receipts / audit trail | `nirium-protocol/nirium` (TS+Py+MCP) | **Killed** |
| Per-service settlement bookkeeping | `Tallybook-Org/tallybook` | **Killed** — closest neighbour to Waypoint; differentiation below |
| Oracle price guard / medianizer | `Stellar-Unified-Price-Oracle/…-Aggregator` (9★, "on-chain outlier filtering (medianizer)") | **Killed** — literally the same product |
| Contract source verification / "verified badge" | `Tech-Gist/veritas-*`, `shilpachittara/SourceProof`, **+ Stellar Registry is live** (`stellar.rgstry.xyz`) and SDF-funded | **Killed** — competing with a public good |
| Quantum-safe / ML-DSA account | `Starseal-soroban/Starseal`, `lightsail-network/manatee-wallet` | **Killed** — occupied 2× in Dec |
| MPP session streaming / pay-per-token | `Handilusa/Ferrule` (847 commitments → 1 tx) | **Killed** |
| Borrow against tokenized RWA | No direct prior art; large real market | **Parked** — highest market fit, but collateral math + liquidation + oracle guards is not safely done in 15 days; fails "working product" |

### Searches that returned nothing (the gap)

- `stellar x402 analytics explorer` → **0**
- `stellar agent payments dashboard indexer` → **0**
- `stellar source code verification registry` → **0**

---

## Why Waypoint survives where the others didn't

The three neighbours that matter, and the exact distinction:

| Existing thing | What it does | Why it isn't this |
|---|---|---|
| **Tallybook** | Bookkeeping for *a service you operate* | **You must integrate/report.** Waypoint reads the chain — zero cooperation from the seller. |
| **vegaforge/tollway** | Observability for *your own agent's* payments | Buyer-side instrumentation, not a public ledger of the market. |
| **Anything else** | Facilitator / SDK / middleware / policy | All of them are **plumbing**. None of them is the **market**: who exists, what they charge, who's actually paying. |

The honest framing — and the one a judge will believe — is not "nobody has built this." It is: **"everyone is building plumbing; nobody built the market. And the reason nobody built the market is that they assumed machine payments are unattributable on Stellar. They're not — here's the proof."**

---

## The product

Three layers, built in this order. **Layer 2 is the demo. Layer 1 is the moat.**

### Layer 1 — Registry (the content asset)

A seller is listed only if Waypoint **probed it and got a real `402 Payment Required` back**. Not a form submission. The probe captures the actual challenge payload:

- `payTo` address, price, asset (SEP-41 contract id), network, scheme, `x402Version`
- 402 latency, whether the challenge is well-formed, whether it's still payable
- re-probe on schedule → price/uptime history, so "listed" decays if you stop being real

Trust is *earned by a machine*, not claimed by a human. That is the whole thesis.

### Layer 2 — Settlement ledger (the proof)

An indexer that consumes:
- published facilitator `signers` (polled from each facilitator's `/supported`)
- Soroban `getEvents` on SEP-41 token contracts (cursor-paginated)
- Horizon transaction records to resolve `fee_account` / `fee_bump_transaction`

and emits only settlements passing the conjunctive rule in §3. Output per seller: volume, tx count, unique payers, asset mix, median ticket size. Every row links to a real tx hash.

**Honesty requirement:** publish a `falsePositives` counter — transfers from a facilitator account that failed the inner-op check. Showing the filter rejecting things is stronger evidence than showing it accept.

### Layer 3 — Consumption surfaces

- **MCP server** (`list_sellers`, `search{category,maxPrice,asset}`, `get_seller_trust`) → an agent can discover a payable API and pay it in one loop. This is what makes it a *market*, not a page.
- **Web UI** — secondary. A table, not a SaaS dashboard. Resist all temptation.
- **Self-listing:** Waypoint publishes its own MCP/API endpoint **as an x402 seller**, so it appears in its own registry. The demo generates its own traffic and is recursively valid.

---

## Rubric mapping (why this scores)

| Criterion | Pts | How it's earned |
|---|---|---|
| **Working product** | 30 | Deterministic pass/fail. One command starts indexer + API + UI against testnet. Every claim backed by a clickable tx hash. Ships a seed set of real probed sellers. |
| **Innovation** | 25 | The attribution method is published nowhere else, and the false-positive discovery (`current_seed` sponsorship) is a genuine finding. Probe-verified listings invert the usual "self-reported directory." |
| **Market fit** | 25 | Organizers named the gap themselves. Three real users: agents (discovery), sellers (proof of traction), SDF/x402 Foundation (adoption metrics). |
| **Code quality** | 20 | TypeScript monorepo, typed clients from `@stellar/stellar-sdk`, unit tests on the attribution predicate seeded with the real false-positive fixture, `AGENTS.md`, `.env.example` with no secrets. |

Ties break on Working product — so the *first* deliverable is a green end-to-end run, not a beautiful UI.

---

## Risk register — how I'd kill my own idea

| Risk | Severity | Mitigation |
|---|---|---|
| **Volume is too thin to look impressive** | High | Registry is the product; ledger is proof. Seed with real probed sellers (the x402 demo, MPP Router, weather-x402, paid-price-api all exist). Ship mainnet *and* testnet views. Never show a big number that isn't real. |
| **A judge says "this is just Tallybook"** | Med | The zero-integration distinction is in the README's first paragraph, with the two side by side. |
| **Attribution has more false positives than expected** | Med | Already found one. Ship the `falsePositives` counter so misses are visible and auditable rather than hidden. |
| **Scope creep into MPP** | Med | MVP = x402 only. MPP-charge shares the SEP-41 transfer shape so it may fall out for free; MPP *sessions* (channel contracts) are explicitly out of scope, listed as roadmap. |
| **Facilitator changes its format** | Low | Signers are discovered dynamically from `/supported`, never hardcoded. Config file for extra facilitators. |
| **Registry is empty at submission** | Med | Probing is cheap and permissionless — seed 10–20 real endpoints by hand, and the probe proves each is live. |
| **Horizon paging timeouts** | Low (observed) | Use Soroban RPC `getEvents` with cursors as primary; Horizon only for per-tx enrichment, with retry/backoff. |

---

## What I could NOT verify (stated honestly)

- **Mainnet facilitator signer list** — `/x402/supported` on mainnet needs a GitHub-OAuth key I don't have. Mainnet attribution currently rests on the fee-bump/channel *pattern*, not a published signer match. Must be confirmed before claiming mainnet numbers.
- **Whether the fee-bumped mainnet transfers I sampled are actually x402** — I did not decode their inner operations. `GAUA7XL5K5…` showing two distinct channel sources is strong circumstantial evidence, not proof.
- **True mainnet x402 volume** — a 2,000-ledger window is too small to extrapolate.
- **MPP session on-chain footprint** — I read the docs, never inspected a real session channel contract on chain.
- **Coinbase's Stellar facilitator** — exists per docs, signer discovery unverified.

---

## Cross-chain lane — feasibility verdict (verified 2026-12-11)

The user asked me to prove CCTP works end-to-end on testnet before staking a build on it. Here is the result.

### It passes the feasibility gate — and it is the highest-volume empty lane

**Contract addresses (published by Circle):**

| Contract | Network | Address |
|---|---|---|
| TokenMessengerMinter | Mainnet | `CAE2G5Z77UP7GYPYGFOWFGW7C7J6I4YP2AFGSADRKQY62SYUFLPNFTXL` |
| MessageTransmitter | Mainnet | `CACMENFFJPJMSDAJQLX4R7K3SFZIW2LJSE3R2UMLGSWHFHS353FVXAZV` |
| CctpForwarder | Mainnet | `CBZL2IH7F6BIDAA3WBNXYKIXSATJGMSW7K5P5MJ6STX5RXN47TZJDF5T` |
| TokenMessengerMinter | Testnet | `CDNG7HXAPBWICI2E3AUBP3YZWZELJLYSB6F5CC7WLDTLTHVM74SLRTHP` |
| MessageTransmitter | Testnet | `CBJ6MTCKKZG73PMDZCJMSFRD7DQEMI4FKDH7CGDSV4W6FHCRBCQAVVJY` |
| CctpForwarder | Testnet | `CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ` |

Stellar's CCTP **domain is 27**. USDC is 7 decimals on Stellar but CCTP messages use 6 — the burn takes only the first 6 decimals.

**Measured live volume (Soroban `getEvents` on mainnet `MessageTransmitter`, sampled ~24h):**

| Event | Count | Meaning |
|---|---|---|
| `message_received` | **595** | USDC arriving **into** Stellar |
| `message_sent` | **205** | USDC leaving Stellar |

That is **~600 inbound cross-chain transfers per day** — Stellar is a **net receiver at ~3:1**. This is by far the strongest volume evidence of any lane I examined, and **zero teams in the hackathon field touch cross-chain.** Testnet contracts are likewise live and have processed traffic.

### Testnet USDC is obtainable — the competing claim is false

`orbit-meter`'s README asserts *"the demo does not hold real testnet USDC (there is no faucet for it)."* That is wrong. `https://faucet.circle.com` ships a chain selector containing:

```
"XLM": "Stellar Testnet"
"Please enter a valid wallet address for Stellar"
```

Circle's official faucet dispenses testnet USDC to a Stellar address. **This de-risks every payments-shaped build on Stellar testnet, including Waypoint** — and it means judges can fund a wallet in ~30 seconds.

### The real product gap (and it is a good one)

Circle's docs state plainly: **CCTP treats `mintRecipient` as a contract address.** A normal Stellar account (`G…`) *cannot* be a direct mint recipient. To land USDC in a real Stellar account you must route through `CctpForwarder` with `hook_data` containing a `forwardRecipient` strkey.

Which means: **you cannot tell a customer "send me USDC from Base to my Stellar address."** No retail payer can construct `destination_domain: 27` + a 32-byte contract recipient + hook-encoded forwarder data. No tool generates that. That is a genuine, structural UX hole on the highest-volume flow on the network.

### Why I am nonetheless *not* switching to it

| | Waypoint (x402 attribution) | Cross-chain payment requests |
|---|---|---|
| Competition in field | 1 (memo-only, cannot see Soroban) | **0** |
| Volume proof | thin on testnet | **595/day, verified** |
| Judge can reproduce | **high** — one mnemonic, `faucet.circle.com`, done | **low** — needs EVM wallet + gas + USDC |
| Build risk | low (all my own code + RPC) | **medium** — EVM leg, Iris attestation, hook encoding |
| Rubric exposure | perceived as "another 402 dashboard" | **fails Working product (30) if the judge can't run the inbound leg** |

**Working product is 30 points and the tiebreaker.** The cross-chain lane's decisive weakness is that its most convincing demo requires the judge to operate an EVM wallet. The Waypoint demo requires one Stellar key.

The cross-chain insight is stronger than the cross-chain *product* is runnable. It stays on the roadmap as the strongest fallback.

**The one thing that would flip me:** if the `hook_data` encoding turns out to be a single field and Circle's Iris attestation API returns in one call, the inbound leg collapses to a script and the risk gap closes. I could not confirm this — every `developers.circle.com` path I tried for the forwarding guide returned 404.


## Competitive field — verified 2026-12-11 (this changes everything)

I searched GitHub for `stellar created:>2026-12-01` → **780 repos**. Filtering to repos explicitly tagged for this hackathon reveals the real field, which is far stronger than assumed.

### Direct evidence of what's already been built for Full Orbit

| Repo | Product | Strength |
|---|---|---|
| `zeinrefo-code/orbitpay` ⭐ | Installment invoice escrow for small merchants (UMKM) | tagged "Full Orbit entry" |
| `aldy007x/orbitpay` | Milestone escrow for cross-border freelancers | tagged "Full Orbit" |
| `AYYAPPARAYUDU/orbitpay-stellar-x402` | — | **3 teams shipped "orbitpay" escrow** |
| `sandi215/kiriman-stellar` | Scheduled family remittance vault, tranche release | complete-sounding |
| `agusher21/agent-wallet` | AI agent wallet w/ on-chain spending limits | tagged "Full Orbit entry" |
| `seois011011-hue/stellar-agent-guard` | Pre-sign guardrails + x402 middleware + MCP | — |
| `simsue-labs/orbit-meter` | 402 pay-per-call data + memo receipt + dashboard + Horizon audit | **85 tests, live tracker, PITCH.md** |
| `Alien-Protocol/Alien_Protocol` | Full RWA lending protocol (vault/pool/liquidation/oracle) | **415 native tests, 93.67% region / 94.89% line coverage** |
| `CodingBabe-1/ChronoVault` | Time-locked inheritance vault w/ passkey | — |
| `FluxPaye/FluxPay` | WhatsApp cross-border payments on Soroban | — |
| `dotmantissa/paygether` | Invite-only atomic checkout | — |
| `owenjacob-dev/stellar-key-recovery-sdk` | Stellar key recovery SDK | — |

### Two findings that force a decision

**1. RWA lending is closed.** `Alien-Protocol/Alien_Protocol` is not a hackathon stub — it's a professionally-built 5-contract protocol with 94.89% line coverage, a RedStone/Reflector oracle adapter, a liquidation engine, a demo video and a live site. Competing against it with a 15-day build is a guaranteed loss on Code quality (20) and probably Working product (30).

**2. The x402 lane is defended — but by an implementation that cannot see x402.** `orbit-meter` states its own limitation explicitly in its README:

> *"only classic payment operations are verified; Soroban token transfers and contract calls are not."*

That matters enormously, because **x402 on Stellar settles through Soroban auth entries and SEP-41 transfers** (see the Stellar docs and my §2 verification). `orbit-meter` verifies *classic* payments carrying a **memo nonce**. It is a different protocol shape. Its "live network tracker" indexes merchants who chose its memo convention.

So the gap the organizers named — *"Public trackers don't cover x402 and MPP payments on Stellar yet"* — is **still open**, specifically for Soroban-native settlements with **zero merchant cooperation**. `orbit-meter` needs the merchant to adopt its scheme. Waypoint reads the chain.

### Lanes that are empty in this field

Nothing in the pool touches: **ZK / confidential tokens** (a named theme), **cross-chain (CCTP / LayerZero / Axelar)** — the headline 2026 feature, **oracles as infrastructure**, **Stellar Registry / contract tooling**, **stablecoin routing/FX**, or **P30 primitives** (muxed contract addresses, ML-DSA).

### Honest recalibration

The field is strong, not weak. `Alien_Protocol` at 94.89% coverage and `orbit-meter` at 85 tests set the bar. **"Just be complete" is necessary, not sufficient.** The differentiator has to be visible in the first 30 seconds of the README.

I am **not** claiming a certain win. Realistic estimate for a well-executed Waypoint: **~55–65% chance of top 10**, driven by (a) it will definitely run, (b) the attribution insight is genuinely unpublished, (c) the organizer named the gap. The downside risk is a judge perceiving it as "another 402 dashboard."


## Build plan (submissions open Dec 14, deadline Dec 29)

Only ~15 working days. Ordered so that a **green end-to-end run exists by day 4** and everything after is additive.

| Day | Deliverable | Done when |
|---|---|---|
| 1 | Monorepo (`scaffold-stellar` or pnpm workspaces), TS configs, `.env.example`, `AGENTS.md` | `pnpm dev` boots an empty shell |
| 2 | **Attribution predicate + tests.** TypeScript module `isX402Settlement(tx, ops, signers)`. Fixtures from the real false-positive tx `f99a5c12…` | Unit tests pass, incl. the negative case |
| 3 | Signer discovery across facilitators (`/supported` poller) | Prints live signer sets for testnet + any other reachable facilitator |
| 4 | **`waypoint index`** — walk `getEvents` cursors, enrich via Horizon, write settlements to SQLite | **Real tx hashes land in the DB. This is the project existing.** |
| 5–6 | **Probe engine** — fetch endpoint, capture 402 challenge, parse `payTo`/price/asset, retry + backoff | 5 real testnet endpoints listed with verified prices |
| 7–8 | Trust + decay: re-probe schedule, price history, uptime %, `verified` vs `stale` vs `unreachable` | A seller's status changes when it stops responding |
| 9–10 | Read API + web table (server-rendered, no auth) | Judge can browse and click through to a tx hash |
| 11 | **MCP server** wrapping the API | Claude can list/search sellers and read trust scores |
| 12 | **Self-listing** — publish Waypoint's own endpoint as an x402 seller; confirm it appears in its own index | Recursive demo works |
| 13 | Mainnet view (once mainnet signer confirmed) + `falsePositives` panel | Numbers defensible |
| 14 | README + demo video + seed registry of 10–20 endpoints | A stranger can clone and run it |
| 15 | Submit. Buffer for disasters. | BUIDL filed before countdown ends |

**Cut lines if behind:** MCP server → mainnet view → uptime history → web polish. Never cut: attribution tests, seed registry, README.

---

## The narrative (half the battle, per your own point)

The submission must answer the judge's four questions before they ask.

**One sentence:**
> "x402 lets agents pay for APIs, but there's no way to find one worth paying, and no way to prove anyone's paying. Waypoint is the probe-verified registry and settlement ledger for machine commerce on Stellar."

**30 seconds:**
> "Every team this month built x402 plumbing — facilitators, SDKs, middleware, spend limits. All of them solve *how to pay*. None solve *what to pay for*. An agent with a wallet is still blind: no list of payable APIs, no price comparison, no way to know a seller is real, and no way for a seller to prove traction. The reason nobody built it is that everyone assumed machine payments can't be attributed on-chain — that a bot's USDC transfer looks exactly like a human's. They can be attributed. The facilitator publishes its signer addresses, and settlements arrive as fee-bump transactions from channel accounts. I verified it against real chain data — here's the tx hash — and I found the case where the obvious filter gives a false positive, which is exactly why nobody trusted this approach. Waypoint indexes the market and counts the money, without a single seller integrating anything."

**The three questions they'll ask, answered up front:**
1. *"Who needs this?"* — an agent choosing a data source; a seller proving traction to a customer or investor; SDF measuring whether agent payments are real.
2. *"What's different?"* — Tallybook requires you to report; we read the chain. Every listing is verified by a machine, not submitted by a human.
3. *"Does it work beyond the demo?"* — signers are discovered dynamically, not hardcoded; the predicate is unit-tested against a real negative fixture; the registry decays when sellers stop responding.

---

## How this maps to your three myths

**"You need a completely original idea."** → Waypoint is not original. Registries and indexers are old ideas. What's original is the *attribution unlock*. The idea is ordinary; the insight is not. That's the version of this that wins.

**"AI gives you an advantage."** → Agreed, it doesn't. The advantage here was **paying for a testnet API key, hitting `/supported`, and reading one transaction field-by-field** — then noticing the op said `current_seed` instead of `transfer`. AI didn't find that; inspecting evidence did. Note that AI gave me three plausible ideas in the first pass, and **the codebase sweep killed all three within ten minutes.** That's the correct division of labour: AI generates, chain data and prior art adjudicate.

**"A working demo is enough."** → This is why the README leads with the problem, not the stack. A judge who reads only the first paragraph should be able to explain Waypoint to another judge. The `falsePositives` panel is deliberate: volunteering your own known weakness is the cheapest credibility you can buy.



