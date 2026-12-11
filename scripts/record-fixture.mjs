#!/usr/bin/env node
// Records a transaction + its operations from Horizon into fixtures/.
// Fixtures must be reproducible from their stated source (see AGENTS.md).
//
//   node scripts/record-fixture.mjs \
//     --hash 2f33c1f4... --network testnet \
//     --out fixtures/testnet-sac-transfer-operation.json \
//     --note "Direct transfer() invocation on the testnet USDC SAC."
import { writeFileSync } from "node:fs";

const NETWORKS = {
  testnet: {
    horizon: "https://horizon-testnet.stellar.org",
    network: "stellar:testnet",
  },
  mainnet: {
    horizon: "https://horizon.stellar.org",
    network: "stellar:mainnet",
  },
};

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}

const hash = arg("hash");
const networkKey = arg("network", "testnet");
const out = arg("out");
const note = arg("note", "");

if (!hash || !out) {
  console.error("usage: node scripts/record-fixture.mjs --hash <hash> [--network testnet|mainnet] --out <path> [--note <text>]");
  process.exit(1);
}

const net = NETWORKS[networkKey];
if (!net) {
  console.error(`unknown network "${networkKey}" (expected testnet or mainnet)`);
  process.exit(1);
}

const txRes = await fetch(`${net.horizon}/transactions/${hash}`);
if (!txRes.ok) {
  console.error(`Horizon ${txRes.status} for transaction ${hash}`);
  process.exit(1);
}
const tx = await txRes.json();

const opsRes = await fetch(`${net.horizon}/transactions/${hash}/operations`);
if (!opsRes.ok) {
  console.error(`Horizon ${opsRes.status} for operations of ${hash}`);
  process.exit(1);
}
const ops = await opsRes.json();

const operations = (ops._embedded?.records ?? []).map((op) => {
  const recorded = {
    type: op.type,
    // Horizon documents `function` and `parameters` for invoke_host_function only.
    ...(op.function === undefined ? {} : { function: op.function }),
    ...(op.parameters === undefined
      ? {}
      : { parameters: op.parameters.map((p) => ({ type: p.type, value: p.value })) }),
  };
  // Kept verbatim because it documents real behaviour we depend on knowing
  // about: it reports SAC side effects, possibly several per operation.
  if (op.asset_balance_changes !== undefined) {
    recorded.asset_balance_changes = op.asset_balance_changes;
  }
  return recorded;
});

const fixture = {
  _note: note,
  _source: `${net.horizon}/transactions/${hash} and /transactions/${hash}/operations`,
  _recordedAt: new Date().toISOString().slice(0, 10),
  _documented: {
    "fee_account": "NOT in the documented Transaction schema; present in live responses",
    "fee_bump_transaction": "NOT in the documented Transaction schema; present in live responses",
    "inner_transaction": "NOT in the documented Transaction schema; present in live responses",
    "envelope_xdr": "documented; the authoritative source for fee-bump detection",
  },
  transaction: {
    hash: tx.hash,
    network: net.network,
    ledger: tx.ledger,
    closedAt: tx.created_at,
    successful: tx.successful,
    sourceAccount: tx.source_account,
    feeAccount: tx.fee_account,
    feeBump: tx.fee_bump_transaction !== undefined && tx.fee_bump_transaction !== null,
    // Documented and stable; used by the indexer to derive fee-bump structure
    // without depending on the undocumented convenience fields above.
    envelopeXdr: tx.envelope_xdr,
    operations,
  },
};

writeFileSync(out, `${JSON.stringify(fixture, null, 2)}\n`, "utf8");
console.log(`wrote ${out}`);
console.log(`  tx        ${tx.hash}`);
console.log(`  ledger    ${tx.ledger}`);
console.log(`  operations ${operations.length}`);
console.log(`  feeBump   ${fixture.transaction.feeBump}`);
