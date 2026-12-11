// Finds operations that invoke `transfer` directly ON the USDC SAC, i.e. the
// exact shape the attribution predicate claims to match. Run:
//   node _research/probe-transfer-shape.mjs
import { Address, xdr } from "@stellar/stellar-sdk";

const RPC = "https://soroban-testnet.stellar.org";
const HORIZON = "https://horizon-testnet.stellar.org";
const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const TRANSFER_TOPIC = "AAAADwAAAAh0cmFuc2Zlcg==";

function decSymbol(b64) {
  try {
    const v = xdr.ScVal.fromXdr(b64, "base64");
    return v.type === "scvSymbol" ? v.sym.toString() : null;
  } catch {
    return null;
  }
}
function decAddress(b64) {
  try {
    const v = xdr.ScVal.fromXdr(b64, "base64");
    return v.type === "scvAddress" ? Address.fromScVal(v).toString() : null;
  } catch {
    return null;
  }
}

async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}

const latest = (await rpc("getLatestLedger", {})).sequence;
const events = (
  await rpc("getEvents", {
    startLedger: latest - 2000,
    filters: [{ type: "contract", contractIds: [USDC] }],
    pagination: { limit: 100 },
  })
).events;

const hashes = [...new Set(events.filter((e) => e.topic[0] === TRANSFER_TOPIC).map((e) => e.txHash))];
console.log(`unique USDC transfer txs in window: ${hashes.length}`);

let directTransfer = 0;
let otherInvocation = 0;
const shapes = new Map();

for (const hash of hashes.slice(0, 24)) {
  let ops;
  try {
    ops = await (await fetch(`${HORIZON}/transactions/${hash}/operations`)).json();
  } catch {
    continue;
  }
  for (const op of ops._embedded?.records ?? []) {
    if (op.type !== "invoke_host_function") continue;
    const p = op.parameters ?? [];
    if (p.length < 2) continue;

    const contract = decAddress(p[0]?.value ?? "");
    const fn = decSymbol(p[1]?.value ?? "");
    const argTypes = p.slice(2).map((x) => x.type).join(",");
    const key = `${fn}(${argTypes}) on ${contract === USDC ? "USDC" : "other"}`;
    shapes.set(key, (shapes.get(key) ?? 0) + 1);

    if (contract === USDC && fn === "transfer") {
      directTransfer += 1;
      if (directTransfer === 1) {
        console.log(`\nFIRST DIRECT transfer ON USDC: ${hash}`);
        console.log(`  arg types: ${argTypes}`);
        console.log(`  from: ${decAddress(p[2].value)}`);
        console.log(`  to:   ${decAddress(p[3].value)}`);
      }
    } else {
      otherInvocation += 1;
    }
  }
}

console.log(`\ndirect transfer() on USDC : ${directTransfer}`);
console.log(`other invocations         : ${otherInvocation}`);
console.log("\nshape histogram:");
for (const [k, v] of [...shapes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
  console.log(`  ${String(v).padStart(3)}x  ${k}`);
}
