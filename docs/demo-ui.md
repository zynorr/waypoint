# Demo

**▶ [Building a Verified Market for Stellar 402](https://www.loom.com/share/d8aade98c9bc4a94befe345253d2ff0e)** — 3 minutes, narrated.

Recorded against the live deployment at `https://waypoint-78.vercel.app`.

Three scenes are **real terminal output**, not prose about it: the live 402
challenge, the attribution predicate running against the recorded false
positive, and the buyer's actual payment. The transcripts those scenes were
rendered from are committed beside this file, so every line can be checked.

## Scenes

| # | Scene | Source | What it establishes |
|---|---|---|---|
| 1 | A real x402 challenge | `term-challenge.txt` | `curl` against a live seller returns `402`, terms in a base64 header: `exact`, `stellar:testnet`, `amount: "10000"` |
| 2 | The problem | `/` | An agent can pay but cannot shop |
| 3 | The registry | `/registry` | 3 sellers, each listed only after a probe answered 402 |
| 4 | Attribution | `term-predicate.txt` | The fee account **matches** a published signer, and the transaction is still rejected: `inner_op_not_transfer`, `current_seed` |
| 5 | The proof | `/registry/rail402-weather` | The challenge **as returned**, not our summary of it |
| 6 | The buyer | `term-pay.txt` | Our own payment: `fee635872ee0…`, HTTP 200, `{"temperature":21}` |
| 7 | The ledger | `/settlements` | 4 attributed settlements, one marked `OURS` |
| 8 | What it refuses to count | `/settlements` → Rejected | 25 rejections with reasons, 20 of them the same heartbeat |
| 9 | Verification | `term-tests.txt` | 85 tests at recording time (the suite is 90 now), 5 typechecks, CI that fails on fabricated fixtures |

## Narration

The script is `narration.mjs`. Each scene is held for exactly the length of its
own synthesized line, so audio and video cannot drift — the durations are
measured from the WAV data chunk, not estimated.

The recorder is committed so the video can be re-recorded against a new
deployment:

```bash
node docs/demo/record.mjs      # narration + frames  (~7 min)
node docs/demo/assemble.mjs    # mux to mp4
```

`record.mjs` needs Windows SAPI (for `Microsoft David Desktop`), Chrome, and an
ffmpeg with an H.264 or MPEG-4 encoder. `assemble.mjs` only needs ffmpeg, so a
muxing failure never costs another capture pass.

The encoded video is hosted rather than committed; the transcripts and recorder
are committed.

## What the recording deliberately does not claim

- **The counts are from the recording session.** It shows three seller cards and
  four settlements, with our payment as the third distinct payer. Later runs found
  more chain activity and a different registry: a catalog duplicate collapsed into
  its payout address, a Render endpoint that had timed out woke up and verified,
  and once the deployment had a facilitator key it sampled more signers. On
  2026-12-15 the live index held **3 sellers, 12 settlements and 118 rejections**
  — 41 of those rejections being the same `current_seed` heartbeat. Those numbers
  move with probe and ingest cadence; `GET /health` is the source of truth, and the
  video is not re-cut to follow a moving index.
- **The deployment serves a live API**, with the recorded snapshot as its fallback.
  The footer names which one the page is reading — "Live index — served by the
  Waypoint API" or "Index snapshot recorded …". If the API is unreachable the page
  degrades to the snapshot rather than showing errors.
- Scene 8's 25 rejections are real, but 20 of them are the same 10-minute
  heartbeat repeated. That is stated in the narration rather than smoothed over.
- Settlements attributed to a seller require that seller to be in the registry.
  The one `unattributed` row is shown as unattributed.
