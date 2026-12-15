# Verified API contract

Everything here was checked against the live network and the official docs on
**2026-12-11**. Where documentation and the live response disagree, both are
recorded. Do not rely on memory or tutorials; update this file when reality moves.

---

## 1. Soroban RPC — `getEvents`

Docs: `developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getEvents`

**Request**

| Field | Type | Notes |
|---|---|---|
| `startLedger` | number | inclusive. **Must be omitted if `cursor` is supplied.** |
| `endLedger` | number | exclusive. Must be omitted if `cursor` is supplied. |
| `filters` | object[] | **max 5 filters** |
| `filters[].type` | string | `system` \| `contract` |
| `filters[].contractIds` | string[] | **max 5 per filter**, `C...` strkey |
| `filters[].topics` | string[][] | 1–4 SegmentMatchers; `*` = one segment, `**` = trailing wildcard |
| `pagination.cursor` | string | opaque; continues the query |
| `pagination.limit` | number | page size |

**Retention** — stock default **120 960 ledgers (~7 days)**. The indexer cannot
backfill past this. Check `getHealth` for `ledgerRetentionWindow`, `oldestLedger`,
`latestLedger` before choosing a start point; a `startLedger` older than
`oldestLedger` returns an error.

**Result**

```
{ events: Event[], latestLedger: number, cursor: string }
```

Event fields **as actually returned** (verified live):

```
type, ledger, ledgerClosedAt, contractId, id, operationIndex, transactionIndex, txHash, topic, value
```

> ⚠️ It is `ledgerClosedAt`, **not** `closedAt`.
> The docs also mention `pagingToken` and `inSuccessfulContractCall`; neither
> appeared in live responses. **Deduplicate on `id`**, which the docs explicitly
> recommend for repeated queries.

---

## 2. Horizon — Transaction object

Docs: `.../resources/transactions/object`

Documented fields include `hash`, `ledger`, `created_at`, `source_account`,
`source_account_sequence`, `successful`, `fee_charged`, `max_fee`,
`operation_count`, `envelope_xdr`, `result_xdr`, `memo`, `signatures`,
`preconditions`.

> ⚠️ **`fee_account`, `fee_bump_transaction` and `inner_transaction` are NOT in
> the documented schema** (verified: those strings do not appear on the page),
> yet the live API returns all three. They are undocumented convenience fields.

**Consequence: the indexer derives fee-bump structure from `envelope_xdr`**,
which *is* documented and is the authoritative encoding:

```js
const parsed = TransactionBuilder.fromXDR(tx.envelope_xdr, Networks.TESTNET);
// parsed.constructor.name === "FeeBumpTransaction"
// parsed.feeSource               → the fee-paying (facilitator) account
// parsed.innerTransaction.source → the channel account
```

Verified on testnet tx `f99a5c12…`: `feeSource` matches the live `fee_account`
exactly, and `innerTransaction.source` matches the outer `source_account`.
Note `parsed.source` is `undefined` on a `FeeBumpTransaction` — do not use it.

---

## 3. Horizon — `invoke_host_function` operation

Docs: `.../operations/object/invoke-host-function`

Documented fields:

| Field | When present |
|---|---|
| `function` | always: `HostFunctionTypeHostFunctionTypeInvokeContract` \| `…CreateContract` \| `…UploadContractWasm` |
| `parameters` | **only for InvokeContract**. `{ type, value }`, value = base64 XDR ScVal |
| `address`, `salt` | only for CreateContract |
| `asset_balance_changes` | **only when the invocation is on a Stellar Asset Contract** |

> ⚠️ **There is no `auth` / `auth_entries` field.** Verified: neither string
> appears in the documentation, and neither is present in live responses. Horizon
> can tell you *what was invoked*, never *who authorised it*. The predicate
> documents this as a known limitation rather than pretending otherwise.

### `asset_balance_changes` is a trap — do not use it as the payment signal

Documented as an array of SAC balance updates: `{ asset_type, code, issuer,
type: transfer|mint|clawback|burn, from, to, amount }`.

Verified on testnet: a **single** operation returned **two** entries, in both
directions, with different amounts (45.4508 and 45.51). It reports the **SAC
balance side effects of the whole operation**, not "this operation is a transfer".

Therefore the predicate selects a payment from the **invoked contract and
function name** (`parameters[0]`, `parameters[1]`), and reads `from` / `to` /
`amount` from `parameters[2..]`. `asset_balance_changes` is at most corroboration.

### Real invocation shapes observed on testnet USDC

Sampled 24 transactions emitting USDC `transfer` events → 20 decodable invocations:

| Count | Shape |
|---|---|
| **4** | `transfer(Address, Address, I128)` **directly on USDC** ← the only payment shape |
| 6 | `replace(Address, U32, U64, Bytes, U32, U64)` on another contract |
| 3 | `place(...)` on another contract |
| 3 | `replace_batch(Address, U32, Vec)` on another contract |
| 2 | `trade(...)` on another contract |
| 1 | `execute_cctp_burn(Address, Bytes, I128, U32, U32)` |
| 1 | `charge_recurring_batch(Vec)` |

A contract that *calls* USDC still emits USDC transfer events, but did not invoke
`transfer` on USDC. Filtering on events alone would misclassify all 16 of those.
This is why the predicate inspects parameters.

---

## 4. Persistence

`node:sqlite` ships with Node 24 (`DatabaseSync`, `StatementSync`). Verified
working round-trip on this machine. **No database dependency is required.**

---

## 5. Fixtures

| File | What it proves |
|---|---|
| `testnet-facilitator-signers.json` | a facilitator publishes its settlement signers at `/supported` |
| `current-seed-false-positive.json` | a fee-bumped transaction that is **not** a payment |
| `testnet-sac-transfer-operation.json` | a real `transfer(Address,Address,I128)` on USDC, fee-bumped by a **non-facilitator** — the exact shape we match, correctly left unattributed |

Record a new one with:

```bash
node scripts/record-fixture.mjs --hash <hash> --network testnet \
  --out fixtures/<name>.json --note "<why this exists>"
```

---

## 6. x402 wire facts

Source: `developers.stellar.org/docs/build/agentic-payments/x402/seller-and-agent-guide`
(and the live `/supported` response).

### Network ids are not ours

| Network | x402 network id | USDC contract (7 decimals) |
|---|---|---|
| Testnet | `stellar:testnet` | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |
| Mainnet | **`stellar:pubnet`** | `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75` |

> ⚠️ **Mainnet is `stellar:pubnet`, not `stellar:mainnet`.** Reading
> `signers["stellar:mainnet"]` finds nothing and looks like "the facilitator
> published no signers". `packages/core/src/networks.ts` is the only place that
> translates; a regression test asserts both directions.

### Prices are base units, not decimals

A dollar price such as `"$0.01"` is converted to USDC base units — on
`stellar:testnet` that is `amount: "100000"`. To charge in another SEP-41
token, the price is:

```
{ "asset": "<contract id>", "amount": "<base units>" }
```

So a challenge carries **base units** while our wire type carries human
decimals. Convert with `toDecimalString(raw, decimals)`; never divide in floats.

### `/supported` shape (verified live, 2026-12-12)

```json
{ "kinds":   [ { "extra": { "areFeesSponsored": true },
                 "network": "stellar:testnet",
                 "scheme": "exact",
                 "x402Version": 2 } ],
  "signers": { "stellar:testnet": ["GCNJB6V5Y…"] } }
```

> The OpenZeppelin facilitator publishes **no `extensions` field**, so it has
> **no Bazaar** catalog. There is no discovery API to enumerate sellers from —
> candidates must be supplied explicitly. Do not invent a catalog endpoint.

### The 402 body is stored raw, deliberately

I could not obtain a verbatim example 402 payload from the docs (the guide
truncated before the response example, and the `simple-paywall` server sources
are not published as plain text). Rather than guess at field names, the probe:

1. stores the seller's **raw body verbatim** and shows it in the UI, and
2. extracts only fields it recognises: `accepts[]`, `scheme`, `network`,
   `payTo`, `asset` (or `extra.asset`), `maxAmountRequired` (or `amount`).

A body that parses but does not yield those fields is recorded as `pending`
with the reason, never `verified`. Once a real seller is probed, the raw body is
the evidence needed to correct the extractor — and correcting it will not have
to fabricate anything.

---

## 7. Bazaar-listed MCP endpoints are not x402-gated

Verified 2026-12-13 against both MCP servers Rail402's Bazaar lists.

I expected these to be pay-per-tool-call and therefore to need a POST probe. They
are not gated at all:

| Endpoint | `initialize` | `tools/list` | `tools/call` |
|---|---|---|---|
| `demo.rail402.dev/mcp` | 200 | 200 — `forecast`, `air_quality`, `hourly_forecast`, `ping` | **200**, never 402 |
| `pmll-x402-seller.vercel.app/mcp` | 200 | 200 — 14 memory tools | **200**, never 402 |

`tools/call` returns `200` with either a result or a JSON-RPC `-32602` input
validation error. **No `Payment-Required` header appears on any call, with or
without valid arguments.** Calls look like:

```
POST /mcp   {"jsonrpc":"2.0","id":3,"method":"tools/call",
             "params":{"name":"forecast","arguments":{"city":"Istanbul"}}}
→ 200, content-type: text/event-stream
  event: message
  data: {"result":{"content":[{"type":"text","text":"MCP error -32602: …"}],
                   "isError":true},"jsonrpc":"2.0","id":3}
```

**Consequences, and a retraction:**

1. There is nothing for a POST probe to find. Adding one would be dead code
   guarding a 402 that does not occur, so `probeEndpoint` stays GET-only.
2. My earlier claim that POST probing "would likely convert 2–3 more Bazaar
   entries into verified sellers" was **wrong**. Their `pending` status is the
   correct outcome, and it is not a probe limitation.
3. It sharpens the catalog finding: Rail402's Bazaar listed 7 testnet resources;
   **1 answered 402**, and 4 of the remainder are not payable at all. A
   directory entry is weaker evidence than it looks.

If a future Bazaar lists an MCP endpoint that *does* gate `tools/call`, the probe
needs a POST path plus a per-tool argument schema — not a guess.



## 8. Facilitator key endpoint: GET, not POST

Reading `/supported` on the OpenZeppelin facilitator requires a bearer token. The
token is free and needs no authentication, but the **method matters**:

```
GET  https://channels.openzeppelin.com/testnet/gen   -> 201 {"apiKey":"..."}
POST https://channels.openzeppelin.com/testnet/gen   -> 401, empty body
```

Verified 2026-12-15. Earlier examples here used `curl -X POST`, copied from a doc
snippet; that now fails with a bare 401 that says nothing about the method. A plain
`curl <url>` uses GET and works.

The key is disposable: request another with the same GET. It grants no funds — it
only unlocks the signer list that attribution starts from. Note that this
facilitator publishes a **single** signer, and that signer is the fee account that
also sponsors unrelated applications, which is where the `current_seed` false
positives in the rejected ledger come from.

