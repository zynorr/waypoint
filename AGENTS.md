# AGENTS.md

Instructions for AI agents and humans working in this repository.

## How to run

```bash
npm install
npm run dev           # API on :8787 and the UI on :3000, pointed at each other
npm run verify        # typecheck all five projects + the test suite
npm test              # tests only
```

`npm run verify` is the gate CI runs. There is no separate lint step.

Node **≥ 22.18** is required: the source is run directly via native TypeScript
type-stripping, and `node:sqlite` is unflagged from 22.13. There is **no build
step** except the web bundle. Do not add a bundler to `packages/core`.

Package manager is **npm workspaces**. Do not introduce pnpm, yarn, turbo, or a
task runner without asking — the constraint is that a judge can clone this and
run it with what is already on their machine.

## Layout

| Path | Purpose |
|---|---|
| `packages/core/src/attribution.ts` | The attribution predicate. The only place that decides whether a transaction is a payment. |
| `packages/core/src/signers.ts` | Facilitator signer discovery from `/supported`. |
| `packages/core/src/registry.ts` | Registry identity: one payout address is one seller. |
| `packages/core/src/types.ts` | Wire types shared with the UI and the MCP server. |
| `apps/api/` | Read API over `node:http` + `node:sqlite`, plus the ingest and probe workers. |
| `apps/api/src/heartbeat.ts` | Writer liveness, published at `/health` so a frozen index cannot look healthy. |
| `apps/mcp/` | MCP server exposing the registry to agents. |
| `apps/buyer/` | Pays a seller over x402, so the payment claim has a transaction hash. |
| `apps/web/` | Registry, ledger and docs UI. |
| `fixtures/` | Recorded chain data. Each file carries `_source` and `_recordedAt`. |
| `docs/api-notes.md` | Verified API behaviour and the traps that cost real debugging time. |
| `docs/demo-ui.md` | The narrated walkthrough, scene by scene. |
| `Dockerfile`, `railway.toml` | The API image and its host. The UI is static and goes elsewhere. |
| `apps/api/scripts/supervise.mjs` | Runs the API plus the probe and ingest writers in one container. |
| `README.md` | The public-facing explanation. |


## Non-negotiables

1. **Never invent data.** No fabricated transaction hashes, volumes, seller
   names, or metrics — not in code, not in fixtures, not in the README. If a
   value is unknown it is `null` and the UI renders `—`.
2. **Fixtures are recorded, not written.** Every file in `fixtures/` must carry
   `_source` and `_recordedAt`, and must be reproducible by querying that source.
   If you add a fixture, record it with a script or state exactly how you
   obtained it.
3. **The false positive must stay rejected.** `fixtures/current-seed-false-positive.json`
   is a real transaction that a naive fee-account filter would count as a
   payment. The test asserting it is rejected must never be deleted, skipped, or
   weakened. It is the reason this project exists.
4. **Do not widen the predicate to make numbers go up.** If attribution finds
   nothing, the answer is "there is nothing", not a looser rule.
5. **Signers are never hardcoded.** They come from the facilitator's
   `/supported` at runtime.
6. **No `any` in `src/`.** `noUnusedLocals`, `noUnusedParameters`,
   `noUncheckedIndexedAccess` and `erasableSyntaxOnly` are all on. Keep them on.
7. **`erasableSyntaxOnly` means no `enum`, no `namespace`, no parameter
   properties.** Node strips types but cannot strip those.

## When adding a reason to `RejectReason`

Update three places in the same commit: the union in `types.ts`, the branch in
`attribution.ts` that emits it, and a test that triggers it. A reason with no
test will rot into a lie.

## Style

- Comments explain *why*, not *what*. The non-obvious clause in `attribution.ts`
  carries the reasoning that makes it defensible; keep that density there.
- Errors are thrown with the URL that failed and the fix, in the message. See
  the 401 branch in `signers.ts`.
- Prefer explicit over clever. This code will be read by a judge under time
  pressure.
- Diagrams are Mermaid in fenced blocks, because GitHub renders them. Quote every
  label (`a["text (x)"]`): an unquoted bracket or parenthesis breaks the diagram
  silently, and there is no test for that.
