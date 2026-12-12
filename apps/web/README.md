# Waypoint Web UI

Discovery and settlement-attribution front end for x402 machine commerce on Stellar.

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_URL` | Base URL for the Waypoint HTTP API (`apps/api`) | `http://localhost:8787` |
| `VITE_USE_MOCK` | `"1"` renders local development records marked `_mock: true`; `"0"` requires a live API | `"1"` |

## Running with development mock data

```bash
npm install
npm run dev          # mock mode defaults on when VITE_API_URL is unset
```

When mock data is active, every mock record carries `"_mock": true` and a banner
displays `Development data — not real settlements`.

## Pointing at the live API

```bash
VITE_USE_MOCK=0 VITE_API_URL="http://localhost:8787" npm run dev
```

## Inspecting UI states

Visit `/dev-states` or append `?state=loading|empty|error|stale|unreachable|partial`
to any data-driven route (`/registry`, `/settlements`, `/registry/:id`).
Append `?mock=0` to simulate `VITE_USE_MOCK=0` with no API running.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

