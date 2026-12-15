import test from "node:test";
import assert from "node:assert/strict";
import {
  formatAmount,
  formatCompactVolume,
  formatCount,
  formatRelativeTime,
  stellarExpertContractUrl,
  stellarExpertTxUrl,
  truncateAddress,
  truncateHash,
} from "./format.ts";
import { MOCK_REJECTED, MOCK_SELLERS, MOCK_SETTLEMENTS } from "./mock-data.ts";

test("formatAmount formats human units with asset code and never uses $", () => {
  assert.equal(formatAmount("0.0010000", "USDC"), "0.001 USDC");
  assert.equal(formatAmount("0.0025", "USDC"), "0.0025 USDC");
  assert.equal(formatAmount("12.50", "XLM"), "12.5 XLM");
  assert.equal(formatAmount(null, "USDC"), "—");
  assert.equal(formatAmount("0.001", "USDC").includes("$"), false);
});

test("formatCompactVolume compacts above 10,000 without currency symbol", () => {
  assert.equal(formatCompactVolume("12400", "USDC"), "12.4K USDC");
  assert.equal(formatCompactVolume("9500", "USDC"), "9,500 USDC");
  assert.equal(formatCompactVolume("12400", "USDC").includes("$"), false);
});

test("truncateAddress and truncateHash match spec", () => {
  const addr = "GDTWXUDL7K4N5Y6H3W4P5Q2R7M8B9C4Z2X6N5V3L4J8K2H7G5FHAD4";
  assert.equal(truncateAddress(addr), "GDTWXU…FHAD4");

  const hash = "5a09784591c2d8f03e4b7a129d6f4081bc2a71e93f04d6c8e2a17f5940db6733";
  assert.equal(truncateHash(hash), "5a097845…db6733");
});

test("formatRelativeTime returns readable relative durations", () => {
  const base = Date.UTC(2026, 11, 11, 12, 0, 0);
  const threeMinsEarlier = new Date(base - 3 * 60_000).toISOString();
  assert.equal(formatRelativeTime(threeMinsEarlier, base), "3m ago");
  assert.equal(formatRelativeTime(null, base), "—");
});

test("formatCount uses tabular US commas and fallback", () => {
  assert.equal(formatCount(1284), "1,284");
  assert.equal(formatCount(null), "—");
});

test("Stellar Expert URLs map testnet and mainnet properly", () => {
  assert.equal(
    stellarExpertTxUrl("stellar:testnet", "abc123"),
    "https://stellar.expert/explorer/testnet/tx/abc123"
  );
  assert.equal(
    stellarExpertTxUrl("stellar:mainnet", "abc123"),
    "https://stellar.expert/explorer/public/tx/abc123"
  );
  assert.equal(
    stellarExpertContractUrl("stellar:testnet", "C123"),
    "https://stellar.expert/explorer/testnet/contract/C123"
  );
  assert.equal(
    stellarExpertContractUrl("stellar:mainnet", "C123"),
    "https://stellar.expert/explorer/public/contract/C123"
  );
});

test("All mock records carry _mock: true and contain zero placeholder clichés", () => {
  for (const s of MOCK_SELLERS) assert.equal(s._mock, true);
  for (const tx of MOCK_SETTLEMENTS) assert.equal(tx._mock, true);
  for (const r of MOCK_REJECTED) assert.equal(r._mock, true);
  const serialized = JSON.stringify({ MOCK_SELLERS, MOCK_SETTLEMENTS, MOCK_REJECTED }).toLowerCase();
  for (const banned of ["lorem", "example.com", "acme", "your company", "testimonial", "trusted by"]) {
    assert.equal(serialized.includes(banned), false, `Found banned term: ${banned}`);
  }
});

test("Every mock rejection reason is one the predicate can actually emit", () => {
  // The union contains only reasons `attributeTransaction` emits, each covered by
  // a test. Notably absent: anything about authorization entries — Horizon
  // exposes no Soroban auth tree, so no such check runs, and mock data must not
  // imply a check that does not exist.
  const EMITTED = new Set([
    "failed_transaction",
    "no_invoke_contract",
    "inner_op_not_transfer",
    "not_sep41_contract",
  ]);
  for (const r of MOCK_REJECTED) {
    assert.ok(EMITTED.has(r.reason), `mock rejection uses unemitted reason: ${r.reason}`);
  }
});
