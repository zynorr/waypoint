# Demo

**`waypoint-demo.webm`** — 28s, VP9, 1418×746, 688 KB. Recorded against the
**live deployment** at https://waypoint-78.vercel.app on 2026-12-15, not against a
local build, so every pixel is what a reviewer sees.

## Scenes

| # | Time | Route | Caption | What it shows |
|---|---|---|---|---|
| 1 | 0:00–0:04 | `/` | *Waypoint — agents can pay for APIs, but they cannot shop* | The thesis, and the live telemetry frame beneath it |
| 2 | 0:04–0:08 | `/registry` | *Three sellers, each listed only after answering a real HTTP 402* | Every card `verified`, 0.001 USDC, uptime 100% |
| 3 | 0:08–0:12 | `/registry/rail402-weather` | *rail402-weather — verified by probe, priced 0.001 USDC* | A seller earned by probing, not submitted |
| 4 | 0:12–0:17 | same, dialog open | *The proof — the seller's own challenge, carried in the Payment-Required header* | The real payload: `amount: "10000"`, the USDC SAC, `areFeesSponsored: true` |
| 5 | 0:17–0:22 | `/settlements` | *Four settlements attributed from chain — one paid by this repo* | `fee63587…` marked **OURS**; the other three unmarked |
| 6 | 0:22–0:28 | `/settlements` → Rejected | *And 25 it refuses to count, including a fee-bumped non-payment — waypoint-78.vercel.app* | The audit trail, led by `current_seed` |

The two moments worth pausing on are **4** and **6**. Four is the claim: what the
seller actually returned. Six is the discipline: the transaction a fee-account
filter would have counted, recorded as rejected.

## Click path to reproduce

```
https://waypoint-78.vercel.app/
  → Registry            (nav)
  → Rail402 Weather     (card)
  → Show the 402 challenge
https://waypoint-78.vercel.app/settlements
  → Rejected tab
```

Every page is a cold load: the SPA rewrite is configured, so `/registry` and
`/settlements` work when typed or linked directly, which is what the recording
does between scenes.

## What it deliberately does not show

The **live API**. There isn't one on this host: a static deployment serves the
recorded index, and the footer records the snapshot timestamp —
*Index snapshot recorded 2026-12-15 11:34 UTC*. The settlements are real and
attributable from chain; they are simply
frozen at build time.

Recording the same six scenes against a running API would require hosting
`apps/api` (long-lived process, writable SQLite, probe scheduler) and setting
`VITE_API_URL`.

## How it was recorded

`record-demo.mjs`, kept outside the repository because it points at
machine-specific Chrome and ffmpeg paths. It:

1. launches headless Chromium with `--remote-debugging-port`
2. drives it over **CDP** — no Playwright dependency, no npm install
3. injects each caption as a fixed bottom bar, screenshots as **JPEG**
4. concatenates the frames with per-scene hold times into an MJPEG stream
5. encodes with Playwright's bundled ffmpeg

Step 3 and 5 are shaped by that ffmpeg build being `--disable-everything`: it
encodes **VP9 only** and has **no `drawtext`**, so captions have to be in the
pixels. It also decodes MJPEG but not PNG, which is why the frames are JPEG.
