# Verified API contract

Everything here was checked against the live network and the official docs on
**2026-12-11**. Where documentation and the live response disagree, both are
recorded. Do not rely on memory or tutorials; update this file when reality moves.

Reproduce any claim with `node _research/probe-envelope.mjs`.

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

