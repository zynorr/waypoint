# Demo

**`waypoint-demo.mp4`** â€” 3:17, narrated, H.264 + AAC, 1440Ã—810, 15.7 MB.
Recorded against the live deployment at `https://waypoint-78.vercel.app`.

Three scenes are **real terminal output**, not prose about it: the live 402
challenge, the attribution predicate running against the recorded false
positive, and the buyer's actual payment. The transcripts they were rendered
from are committed beside this file, so every line can be checked.

## Scenes

| # | Scene | Source | What it establishes |
|---|---|---|---|
| 1 | A real x402 challenge | `term-challenge.txt` | `curl` against a live seller returns `402`, terms in a base64 header: `exact`, `stellar:testnet`, `amount: "10000"` |
| 2 | The problem | `/` | An agent can pay but cannot shop |
| 3 | The registry | `/registry` | 3 sellers, each listed only after a probe answered 402 |
| 4 | Attribution | `term-predicate.txt` | The fee account **matches** a published signer, and the transaction is still rejected: `inner_op_not_transfer`, `current_seed` |
| 5 | The proof | `/registry/rail402-weather` | The challenge **as returned**, not our summary of it |
| 6 | The buyer | `term-pay.txt` | Our own payment: `fee635872ee0â€¦`, HTTP 200, `{"temperature":21}` |
| 7 | The ledger | `/settlements` | 4 attributed settlements, one marked `OURS` |
| 8 | What it refuses to count | `/settlements` â†’ Rejected | 25 rejections with reasons, 20 of them the same heartbeat |
| 9 | Verification | `term-tests.txt` | 85 tests, 5 typechecks, CI that fails on fabricated fixtures |

## Narration

The script is `narration.mjs`. Each scene is held for exactly the length of its
own synthesized line, so audio and video cannot drift â€” the durations are
measured from the WAV data chunk, not estimated.

Regenerate with:

```bash
node docs/demo/record.mjs      # narration + frames  (~7 min)
node docs/demo/assemble.mjs    # mux to mp4
```

`record.mjs` needs Windows SAPI (for `Microsoft David Desktop`), Chrome, and an
ffmpeg with an H.264 or MPEG-4 encoder. `assemble.mjs` only needs ffmpeg, so a
muxing failure never costs another capture pass.

## What the recording deliberately does not claim

- The deployment serves an **index snapshot**, not a live API. The footer says
  when it was recorded.
- Scene 8's 25 rejections are real, but 20 of them are the same 10-minute
  heartbeat repeated. That is stated in the narration rather than smoothed over.
- Settlements attributed to a seller require that seller to be in the registry.
  The one `unattributed` row is shown as unattributed.
