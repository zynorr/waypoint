# Stellar Hacks: Full Orbit — Hackathon Brief

> Source: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail (scraped 2026-12-11)
> Organizer: **Stellar Development Foundation** (SDF) · Platform: DoraHacks
> Original HTML snapshots: `./_research/*.html`

## TL;DR

| Field | Value |
|---|---|
| Theme | **None.** "No required theme, no required tech." (2026 Year in Review edition) |
| Prize pool | **$10,000 USD**, paid in **XLM**, top 10 projects |
| Submissions open | **Dec 14, 2026** |
| Submission deadline | **Dec 29, 2026** (event window closes 20:00 UTC; DoraHacks countdown is the official clock) |
| Stack | Stellar + Soroban. Testnet or mainnet, your choice. |
| Required | Open-source repo + something that runs on Stellar + run instructions |
| Optional | Demo video, live link |
| Registered hackers | 169 (as of scrape) |
| Links | [Details](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail) · [Ideas](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/ideas) · [Resources](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/resources) · [Rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules) |

**Time left at scrape:** ~18.5 days to deadline, ~2.7 days until submissions open.

---

## Judging — 100 points

Only work done **during the submission period** (Dec 14–29) is scored.

| Criterion | Points | What it means |
|---|---|---|
| Working product | **30** | Does it build, run, and do what the README says? |
| Innovation | **25** | New for Stellar, or a real twist on a known idea? |
| Market fit | **25** | Who is it for, and would they actually use it? |
| Code quality | **20** | Would another developer trust it and build on it? |

- **Ties go to the higher Working product score.**
- "Anything the judges can't confirm counts as not done."
- Judges will **clone, build and run** your repo and check on-chain references.
- Gaming the judging = disqualification.

> Practical read: **Working product (30) + Code quality (20) = 50 points** for a solid, verifiable, runnable build. A sharp, small, working project beats an unfinished moonshot — the brief says this explicitly.

---

## Submission requirements (light, but strict)

1. **Open-source repo** — public GitHub / GitLab / Bitbucket with full source.
2. **Clear README** — what it does, who it's for, how to run it. If something is unfinished or mocked, **say so**. "We'd rather see an honest work-in-progress than a polished mystery."
3. **Something that runs on Stellar** — testnet or mainnet. Include **contract IDs or a few transaction hashes** so judges can verify it.
4. **Clear run instructions** — setup steps, env vars (**no secrets**), and the one command that starts the demo. Put it in a `## How to run` section of the README **or** an `AGENTS.md` file. A live link also works.
5. Demo video — **optional**.

Also: repo **as it stood at the deadline** is what gets judged. One prize per project. Must be original work / properly licensed third-party code.

---

## Prizes (paid in XLM)

| Place | USD |
|---|---|
| 1st | $3,000 |
| 2nd | $2,000 |
| 3rd | $1,250 |
| 4th | $1,000 |
| 5th | $750 |
| 6th–10th | $400 each |

**Payment mechanics:** each winning project names one **payee**; payee passes ID verification via **Didit** (gov photo ID + live selfie + sanctions/PEP screening) within **14 days** of notice, provides a Stellar address they control + tax forms (W-9 / W-8BEN), then gets paid normally within 30 days. XLM amount = USD value at market rate on send day. If fewer than 10 eligible submissions qualify, remaining prizes are **not** awarded.

---

## Eligibility (Section 3 of the Rules)

- 18+ and age of majority where you live.
- Not in / resident of Cuba, Iran, North Korea, Syria, Russian-controlled regions of Ukraine, or other comprehensively U.S.-sanctioned regions.
- Not on SDN / UN / EU / UK restricted-party lists.
- Not where receiving/holding crypto is illegal or unlicensed.
- Not SDF staff, Stellar Hacks team, a judge, or immediate family/household of one.
- Participation doesn't violate an employer agreement.

---

## What shipped on Stellar in 2026 (the "mixtape")

Six protocol upgrades in one year — that's the raw material.

- **P25 "X-Ray"** (Jan) — BN254 + Poseidon host functions → **on-chain ZK proof verification**
- **P26 "Yardstick"** (May) — contracts can create trustlines and accounts, precise TTL control, more BN254 math
- **P27 "Zipper"** (Jul) — **delegated authentication** for smart accounts
- **P28 "Adapter"** (Sep) — faster ledgers, one-update fleet upgrades, sparse maps
- **P29** — (listed in the mixtape but no dedicated resource link)
- **P30 "Bell"** (Nov) — **muxed contract addresses**, **ML-DSA post-quantum signature verification**, millisecond timestamps

Ecosystem context:
- RWA on Stellar: ~$785M → **$5B+** (SAFO, SWEEP, JQQQ)
- Monthly payment volume: $1.8B (Jan) → **$18.5B** (Oct)
- New stablecoins: **USDT0, USDe, MGUSD, YLDS** (joining USDC, EURC, PYUSD)
- Cross-chain live: **Axelar, Circle CCTP, LayerZero**
- Agent payments live on mainnet: **x402** and **MPP**
- Privacy: audited **Confidential Tokens** lib, **Stellar Private Payments** preview, **Noir** + **RISC Zero** verifiers
- Oracles: **Reflector, RedStone, Pyth, Chainlink**
- DeFi: **Curve, Sushi, AXIS, Zenex, Templar** launched; **Blend v2.1**
- Tooling: **Smart Account Kit, OpenZeppelin Contracts v0.8, Stellar Registry, Scaffold Stellar, Stellar Skills, Raven MCP**
- Wallets: **Freighter → Varial**; **MetaMask** made Stellar a default network

---

## Ideas tab — prompts, not requirements

Graded from mild to wild. Brief says: *"A sharp, working 'mild' project beats an unfinished moonshot."*

### 🟢 Mild (very buildable)
- **Price guard** — contract reads 2–3 oracles (Reflector, RedStone, Chainlink), takes median, refuses stale or diverging prices. "Every lending app needs one."
- **Deposit from any chain** — Circle CCTP flow so a user arrives with USDC from another chain in one step.
- **No seed phrase, no fees** — passkey signup + smart account + sponsored transactions wired into a real app.
- **Paid API, your choice of dollar** — endpoint behind x402 settling in **EURC or USDT0** instead of USDC.
- **Name it and prove it** — publish a contract to **Stellar Registry** with a reproducible build + "verified source" badge.

### 🟡 Medium (meatier)
- **Agent wallet with real limits** — smart account letting an agent pay over x402/MPP within a daily budget and approved-merchant allowlist.
- **Checkout for the CLI** — Stellar CLI plugin that pays x402 and MPP endpoints from the command line.
- **Put tokenized assets to work** — billions in tokenized funds/treasuries sit unused in DeFi; build borrow-against or clean-exit flows via Blend, Templar, Curve, AXIS.
- **Agent payments dashboard** — public trackers don't cover x402/MPP on Stellar. Index and display them.
- **Yield router** — move balances between vaults/pools (DeFindex, Blend, Spectra) on live rates, with clear risk labels.

### 🟠 Spicy (more moving parts)
- **Quantum-safe account** — smart account verifying **ML-DSA** signatures (new in P30).
- **Confidential token wallet** — browser-side proof generation, balance tracking, auditor **view key**.
- **One update, whole fleet** — contract factory upgrading every instance at once via P28 shared executables.
- **One contract, a million deposit addresses** — muxed contract addresses (P30) for per-user deposit addresses on a single contract.

### 🔴 Wild (moonshots)
- **A market Stellar doesn't have yet** — prediction market, options venue, or collateral-backed stablecoin, with proper oracle guards.
- **Pay per token** — streaming micropayments for AI inference over MPP payment channels, metered per second / per token.
- **Cross-chain treasury agent** — agent moving funds across chains via CCTP + LayerZero + Axelar under a human-set spending policy.

### ⚠️ "Already built (a lot)" — judged harshly for originality
Shielded pools & mixers · x402 paywalls · agent registries/marketplaces · ZK KYC gates · proof-of-reserves demos · Battleship or poker clones.
Still can win, but originality is scored against what already exists.

---

## Pinned versions — build against Protocol 30 "Bell"

Mainnet **and** testnet both run P30.

| Tool | Version |
|---|---|
| Stellar CLI | **30.0.1** |
| Soroban Rust SDK | **30.0.0** |
| JavaScript SDK | **17.4.0** (Node **22.12+**) |

Live list: https://developers.stellar.org/docs/networks/software-versions

> ⚠️ If you're reusing a ZK contract built with Soroban SDK **25.0.0–25.2.x**, rebuild it on a current SDK first.

---

## Resource links (curated from the Resources tab)

### Protocols
- X-Ray / P25: https://stellar.org/blog/developers/stellar-x-ray-protocol-25-upgrade-guide
- Yardstick / P26: https://stellar.org/blog/foundation-news/stellar-yardstick-protocol-26-upgrade-guide
- Zipper / P27: https://stellar.org/blog/foundation-news/stellar-zipper-protocol-27-upgrade-guide
  - Delegate-auth example: https://developers.stellar.org/docs/build/smart-contracts/example-contracts/delegate-auth
- Adapter / P28: https://stellar.org/blog/developers/adapter-protocol-28-upgrade-guide
- Bell / P30: https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide
- All upgrades: https://stellar.org/protocol-upgrades · Network limits: https://lab.stellar.org/network-limits

### Smart accounts & passkeys
- Smart wallets guide: https://developers.stellar.org/docs/build/guides/contract-accounts/smart-wallets
- Smart Account Kit (TS client for OZ smart accounts): https://github.com/stellar/smart-account-kit
- OpenZeppelin Relayer (sponsored fees): https://developers.stellar.org/docs/tools/openzeppelin-relayer
- Passkey Guestbook tutorial ("fastest route to a seedless demo"): https://developers.stellar.org/docs/build/apps/guestbook
- ⚠️ Smart-account client kits have **not** completed a public audit → keep demos on testnet / small value.

### Agent payments
- x402: https://developers.stellar.org/docs/build/agentic-payments/x402
- x402 facilitator on Stellar: https://developers.stellar.org/docs/build/agentic-payments/x402/built-on-stellar
- MPP (one-off charges + streaming over payment channels): https://developers.stellar.org/docs/build/agentic-payments/mpp
- Stellar CLI for Agents: https://developers.stellar.org/docs/tools/cli/agent-cli
- Pay for APIs with x402 from the CLI: https://developers.stellar.org/docs/tools/cli/agent-cli/guides/pay-for-apis-x402
- CLI plugins list: https://developers.stellar.org/docs/tools/cli/plugins-list

### Stablecoins & cross-chain
- USDT0: https://developers.stellar.org/launch/usdt0 · w/ LayerZero (mainnet only): https://developers.stellar.org/docs/tokens/usdt0-layerzero
- Circle CCTP (**works on testnet**): https://developers.stellar.org/docs/tokens/cross-chain-transfers
  - Contract addresses: https://developers.circle.com/cctp/references/stellar-contracts
- LayerZero on Stellar (testnet endpoint available): https://docs.layerzero.network/v2/developers/stellar/overview
- Axelar: https://docs.axelar.dev/dev/send-tokens/stellar/intro/
- Asset issuance stack (regulated tokens, vaults, compliance): https://developers.stellar.org/docs/tokens/asset-issuance-stack
- ⚠️ Some assets are allowlisted or have clawback enabled. **Check an asset's flags and verify the issuer**, not just the asset code.

### Oracles
- Providers (Reflector, RedStone, Chainlink, Pyth) w/ mainnet + testnet addresses: https://developers.stellar.org/docs/data/oracles/oracle-providers
- ⚠️ Never trust a single price feed for anything that moves money. Check freshness + liquidity.

### Privacy & ZK
- ZK on Stellar: https://developers.stellar.org/docs/build/apps/zk
- Privacy on Stellar: https://developers.stellar.org/docs/build/apps/privacy
- Confidential Tokens (OpenZeppelin): https://docs.openzeppelin.com/stellar-contracts/tokens/confidential/confidential
- Stellar Private Payments (dev preview): https://stellar.org/blog/developers/developer-preview-stellar-private-payments
- RISC Zero verifier tutorial: https://stellar.org/blog/developers/risc-zero-verifier
- Noir / UltraHonk verifier: https://github.com/NethermindEth/rs-soroban-ultrahonk
- Groth16 verifier example: https://github.com/stellar/soroban-examples/tree/main/groth16_verifier
- ⚠️ Most privacy apps are **testnet previews**. The Noir verifier proves a statement holds but **does not hide inputs yet** — for hidden inputs today use a **Groth16** stack.

### DeFi
- Blend (lending): https://docs.blend.capital/mainnet-deployments
- Soroswap: https://soroswap.finance · DeFindex: https://defindex.io · Aquarius: https://aqua.network
- Curve on Stellar: https://news.curve.finance/curve-is-live-on-stellar
- AXIS (order book): https://axis.markets/docs/developers/overview/
- Zenex (perps): https://zenex-docs.pages.dev/deployments/contract-addresses
- Templar Precept: https://www.templarfi.org/blog/precept
- XOXNO (hub-and-spoke lending + swap aggregator): https://xoxno.com/docs/stellar-lending/overview
- DeFi security standards: https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices

### Dev tooling
- Stellar CLI: https://developers.stellar.org/docs/tools/cli
- Scaffold Stellar (contracts + frontend + typed clients): https://developers.stellar.org/docs/tools/scaffold-stellar
- OpenZeppelin Contracts for Stellar: https://developers.stellar.org/docs/tools/openzeppelin-contracts
- Stellar Registry (on-chain names + versions): https://developers.stellar.org/meetings/2026/11/12
- RPC queryEvents (beta): https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/queryEvents
- RPC providers: https://developers.stellar.org/docs/data/apis/rpc/providers
- Fuzzing & property testing: https://developers.stellar.org/docs/build/guides/testing/fuzzing

### AI dev assistance
- **Stellar Raven MCP** (SDF's MCP server, docs + live ecosystem data): https://raven.stellar.org
  - Endpoint: `https://raven.stellar.org/mcp` · Playground: https://raven.stellar.org/playground
  - Source: https://github.com/stellar-experimental/stellar-raven
- Building with AI: https://developers.stellar.org/docs/build/building-with-ai
- Stellar Skills (agent-readable guides): https://skills.stellar.org/
- Stellar Dev Skill repo: https://github.com/stellar/stellar-dev-skill
- llms.txt: https://developers.stellar.org/llms.txt

### Wallets
- Stellar Wallets Kit (React/Vue/Angular/vanilla): https://stellarwalletskit.dev
  - Repo: https://github.com/Creit-Tech/Stellar-Wallets-Kit
- Varial (formerly Freighter): https://stellar.org/blog/foundation-news/freighter-is-now-varial
- Six ways to connect a wallet: https://developers.stellar.org/meetings/2026/08/20

### Numbers / reports
- Q1: https://stellar.org/blog/foundation-news/q1-2026-execution-at-network-scale
- Q2: https://stellar.org/blog/foundation-news/q2-2026-what-stellar-was-built-for-has-arrived
- Q3: https://stellar.org/blog/foundation-news/q3-2026-the-rail-put-to-work

### Core tools
- Docs: https://developers.stellar.org/
- Stellar Lab (inspect txs, fund testnet, explore contracts): https://lab.stellar.org
- SDKs: https://developers.stellar.org/docs/tools/sdks

### Community
- **Stellar Hacks Telegram**: https://t.me/+xbR70co9lYU1YmQx
- **Stellar Dev Discord**: https://discord.gg/stellardev
- Ecosystem resources: https://github.com/stellar/ecosystem-resources/
- Hackathon FAQ: https://github.com/briwylde08/stellar-hackathon-faq
- Ecosystem DB (check what already exists before building): https://github.com/lumenloop/stellar-ecosystem-db

> ⚠️ **Scam warning:** the team will never DM you first asking for keys, seed phrases, or payment.

---

## Scoring strategy notes

Given the rubric weights, the highest-expected-value build shape:

1. **Ship something that runs end-to-end on testnet first**, then deepen. Working product is the single biggest block (30) **and** the tiebreaker.
2. **Put real contract IDs + tx hashes in the README.** "Anything the judges can't confirm counts as not done" — unverifiable claims are worth 0.
3. **Write `## How to run` (README) and an `AGENTS.md`.** Judges will literally clone and run it; a broken setup is the cheapest way to lose 30 points.
4. **Be explicit about what's mocked.** Honesty is rewarded; a "polished mystery" is penalized.
5. **Pick a Mild/Medium idea and add one Spicy technical hook** (ML-DSA verification, muxed contract addresses, CCTP + x402 together). Innovation (25) without risking the working-product score.
6. **Avoid the listed overdone categories** unless you have a genuinely new angle.

### Highest-leverage untapped gaps called out in the brief
- **Agent payments dashboard** — "public trackers don't cover x402 and MPP payments on Stellar yet."
- **Price guard / oracle medianizer** — "every lending app needs one," and it's a small, verifiable contract.
- **Tokenized funds sitting idle in DeFi** — huge TVL, almost no DeFi utilization.

---

## Checklist before submitting

- [ ] Public repo (GitHub / GitLab / Bitbucket), license chosen
- [ ] README: what it does, who it's for, honest status
- [ ] `## How to run`: setup, env vars (no secrets), single start command
- [ ] `AGENTS.md` with the same (or a working live link)
- [ ] Contract IDs and/or tx hashes that resolve on a block explorer
- [ ] Verified the deployed contract still works at the deadline commit
- [ ] (Optional) demo video
- [ ] Submitted as a BUIDL on DoraHacks before the countdown hits zero
- [ ] If you win: reply to notice fast — ID verification + tax forms due within **14 days**



