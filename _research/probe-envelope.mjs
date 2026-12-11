// Verifies documented behaviour before the indexer depends on it.
// Run: node _research/probe-envelope.mjs
import { TransactionBuilder, Networks } from "@stellar/stellar-sdk";

const HORIZON = "https://horizon-testnet.stellar.org";
const RPC = "https://soroban-testnet.stellar.org";
const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const FALSE_POSITIVE = "f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303";

async function rpc(method, params = {}) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  return json.result;
}

const tx = await (await fetch(`${HORIZON}/transactions/${FALSE_POSITIVE}`)).json();

console.log("=== 1. which fields does Horizon actually return? ===");
for (const k of ["envelope_xdr", "fee_account", "fee_bump_transaction", "inner_transaction", "max_fee"]) {
  console.log(`  ${k.padEnd(24)} present=${k in tx}`);
}

console.log("\n=== 2. can the DOCUMENTED envelope_xdr reproduce it? ===");
const parsed = TransactionBuilder.fromXDR(tx.envelope_xdr, Networks.TESTNET);
const isFeeBump = parsed.constructor.name === "FeeBumpTransaction";
console.log(`  parsed class           ${parsed.constructor.name}`);
console.log(`  isFeeBump              ${isFeeBump}`);
console.log(`  feeSource              ${parsed.feeSource ?? "-"}`);
console.log(`  outer source           ${parsed.source}`);
if (parsed.innerTransaction) {
  console.log(`  inner source           ${parsed.innerTransaction.source}`);
  console.log(`  inner operation count  ${parsed.innerTransaction.operations.length}`);
  console.log(`  inner op[0] type       ${parsed.innerTransaction.operations[0]?.type}`);
}
console.log(`  fee_account matches    ${parsed.feeSource === tx.fee_account}`);

console.log("\n=== 3. is asset_balance_changes populated on a real SAC transfer? ===");
const latest = (await rpc("getLatestLedger")).sequence;
const events = (
  await rpc("getEvents", {
    startLedger: latest - 2000,
    filters: [{ type: "contract", contractIds: [USDC] }],
    pagination: { limit: 50 },
  })
).events;

const TRANSFER_TOPIC = "AAAADwAAAAh0cmFuc2Zlcg==";
const hash = events.find((e) => e.topic[0] === TRANSFER_TOPIC)?.txHash;
console.log(`  sampled USDC transfer ${hash ?? "NONE FOUND"}`);

if (hash) {
  const ops = await (await fetch(`${HORIZON}/transactions/${hash}/operations`)).json();
  const op = ops._embedded.records.find((o) => o.type === "invoke_host_function");
  console.log(`  function               ${op?.function}`);
  console.log(`  parameter types        ${(op?.parameters ?? []).map((p) => p.type).join(", ")}`);
  console.log(`  asset_balance_changes  ${JSON.stringify(op?.asset_balance_changes)}`);
}

console.log("\n=== 4. do the events carry the field names the docs promise? ===");
const sample = events[0];
console.log(`  event keys             ${sample ? Object.keys(sample).join(", ") : "no events"}`);
