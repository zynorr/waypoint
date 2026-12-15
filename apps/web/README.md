# Waypoint Web UI

Registry, settlement ledger and docs front end for x402 machine commerce on
Stellar. Static Vite build; talks to `apps/api` when one is reachable, otherwise
renders the index recorded at build time.

## Data sources

`src/lib/api.ts` picks one of three, in this order:

| Source | When | Honest? |
|---|---|---|
| `api` | `VITE_API_URL` is set, or the page has `?mock=0` | Yes — live read of a running index |
| `snapshot` | nothing configured (the deployed default) | Yes — real chain data, frozen at build time, timestamped in the footer |
| `mock` | `VITE_USE_MOCK=1` or `?mock=1` | No — invented records, always behind a `Development data` banner |

Snapshots are produced by `node scripts/export-snapshot.mjs` from the local
`waypoint.db`. Regenerate after an ingest run and commit the result.

## Environment variables

All are build-time: Vite inlines them, so changing one needs a rebuild.

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_URL` | Base URL of the read API (`apps/api`) | unset → snapshot mode |
| `VITE_USE_MOCK` | `1` renders invented records, `0` requires the API | `0` |
| `VITE_WAYPOINT_PAYER` | Which payer address is marked `OURS` in the ledger | this repo's buyer |

## Checks

```bash
npm run typecheck
npm test
npm run build      # emits to apps/web/dist and the repository root's dist
```

## Inspecting UI states

Visit `/dev-states`, or append `?state=loading|empty|error|stale|unreachable|partial`
to any data-driven route (`/registry`, `/settlements`, `/registry/:id`).
