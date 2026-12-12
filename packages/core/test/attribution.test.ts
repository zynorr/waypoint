import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";

import {
  attributeTransaction,
  decodeAddress,
  decodeSymbol,
  EnvelopeParseError,
  parseEnvelope,
  toBaseUnits,
  toDecimalString,
} from "../src/index.ts";
import type {
  Asset,
  AttributionConfig,
  AttributionOutcome,
  ObservedTransaction,
} from "../src/index.ts";

const FIXTURES = path.resolve(import.meta.dirname, "../../../fixtures");

function loadFixture<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(FIXTURES, name), "utf8")) as T;
}

const USDC_TESTNET = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const FACILITATOR = "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN";
const PAYER = "GDTWXUDLKWIS2BI6FKJAVTFL6US4TIP4YP3LYPT7RYT5IGOQ2WKFHAD4";
const MERCHANT = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

const USDC: Asset = { code: "USDC", contract: USDC_TESTNET, decimals: 7 };

const config: AttributionConfig = {
  network: "stellar:testnet",
  signers: new Map([[FACILITATOR, "OpenZeppelin Relayer"]]),
  tokens: new Map([[USDC_TESTNET, USDC]]),
};

/* ------------------------------------------------------------------ helpers */

function scValAddress(id: string): string {
  return Address.fromString(id).toScVal().toXdr("base64");
}

interface TransferArgs {
  contract?: string;
  fn?: string;
  from?: string;
  to?: string;
  amount?: bigint;
  dropAmount?: boolean;
}

/** Build Horizon-shaped parameters for an InvokeContract call. */
function invokeParams(args: TransferArgs = {}): Array<{ type: string; value: string }> {
  const params: Array<{ type: string; value: string }> = [
    { type: "Address", value: scValAddress(args.contract ?? USDC_TESTNET) },
    { type: "Sym", value: xdr.ScVal.scvSymbol(args.fn ?? "transfer").toXdr("base64") },
    { type: "Address", value: scValAddress(args.from ?? PAYER) },
    { type: "Address", value: scValAddress(args.to ?? MERCHANT) },
  ];
  if (args.dropAmount !== true) {
    params.push({
      type: "I128",
      value: nativeToScVal(args.amount ?? 1000n, { type: "i128" }).toXdr("base64"),
    });
  }
  return params;
}

function buildTx(overrides: Partial<ObservedTransaction> = {}): ObservedTransaction {
  return {
    hash: "0000000000000000000000000000000000000000000000000000000000000001",
    network: "stellar:testnet",
    ledger: 6_200_000,
    closedAt: "2026-12-11T12:00:00Z",
    successful: true,
    sourceAccount: PAYER,
    feeAccount: FACILITATOR,
    feeBump: true,
    operations: [{ type: "invoke_host_function", parameters: invokeParams() }],
    ...overrides,
  };
}

function expectRejected(outcome: AttributionOutcome) {
  assert.equal(outcome.kind, "rejected", `expected a rejection, got "${outcome.kind}"`);
  if (outcome.kind !== "rejected") throw new Error("unreachable");
  return outcome.rejection;
}

function expectSettlement(outcome: AttributionOutcome) {
  assert.equal(outcome.kind, "settlement", `expected a settlement, got "${outcome.kind}"`);
  if (outcome.kind !== "settlement") throw new Error("unreachable");
  return outcome.settlement;
}

/* -------------------------------------------------------------------- tests */

interface FalsePositiveFixture {
  expected: { kind: string; reason: string };
  transaction: ObservedTransaction;
}

describe("clause 1 alone is not enough", () => {
  it("rejects the recorded current_seed false positive", () => {
    const fixture = loadFixture<FalsePositiveFixture>("current-seed-false-positive.json");
    const tx = fixture.transaction;

    // The fixture is only meaningful if a naive filter would have accepted it.
    assert.equal(tx.feeBump, true, "fixture must be a fee-bump transaction");
    assert.ok(
      config.signers.has(tx.feeAccount),
      "fixture's fee account must be a published facilitator signer, otherwise it proves nothing",
    );

    const rejection = expectRejected(attributeTransaction(tx, config));

    assert.equal(rejection.reason, fixture.expected.reason);
    assert.equal(rejection.txHash, tx.hash);
    assert.equal(rejection.feeAccount, tx.feeAccount);
    assert.equal(rejection.facilitatorName, "OpenZeppelin Relayer");
    assert.match(rejection.detail, /current_seed/);
  });
});

describe("clauses 1 + 2 + 3 together", () => {
  it("attributes a SEP-41 transfer as a settlement", () => {
    const settlement = expectSettlement(attributeTransaction(buildTx(), config));

    assert.equal(settlement.amount, "0.0001");
    assert.equal(settlement.asset.code, "USDC");
    assert.equal(settlement.asset.decimals, 7);
    assert.equal(settlement.from, PAYER);
    assert.equal(settlement.to, MERCHANT);
    assert.equal(settlement.confidence, "confirmed");
    assert.equal(settlement.sellerId, null);
    assert.equal(settlement.facilitator.name, "OpenZeppelin Relayer");
    assert.equal(settlement.facilitator.feeAccount, FACILITATOR);
    assert.equal(settlement.evidence.feeBump, true);
    assert.equal(settlement.evidence.innerFunction, "transfer");
    assert.equal(settlement.evidence.contractId, USDC_TESTNET);
    assert.equal(settlement.evidence.signerMatched, true);
  });

  it("handles single-signer mode (no fee bump) via the transaction source", () => {
    const tx = buildTx({
      feeBump: false,
      sourceAccount: FACILITATOR,
      feeAccount: FACILITATOR,
    });

    const settlement = expectSettlement(attributeTransaction(tx, config));

    assert.equal(settlement.evidence.feeBump, false);
    assert.equal(settlement.channelSource, FACILITATOR);
    assert.equal(settlement.facilitator.feeAccount, FACILITATOR);
  });
});

describe("rejections", () => {
  it("ignores transactions no facilitator touched", () => {
    const outcome = attributeTransaction(
      buildTx({ feeBump: false, sourceAccount: MERCHANT, feeAccount: MERCHANT }),
      config,
    );
    assert.equal(outcome.kind, "ignored");
  });

  it("ignores a transaction from another network rather than guessing", () => {
    const outcome = attributeTransaction(buildTx({ network: "stellar:mainnet" }), config);
    assert.equal(outcome.kind, "ignored");
  });

  it("rejects failed transactions", () => {
    const rejection = expectRejected(
      attributeTransaction(buildTx({ successful: false }), config),
    );
    assert.equal(rejection.reason, "failed_transaction");
  });

  it("rejects a transfer to a contract that is not an allowlisted token", () => {
    const notAToken = "CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ";
    const rejection = expectRejected(
      attributeTransaction(
        buildTx({
          operations: [
            { type: "invoke_host_function", parameters: invokeParams({ contract: notAToken }) },
          ],
        }),
        config,
      ),
    );
    assert.equal(rejection.reason, "not_sep41_contract");
    assert.match(rejection.detail, /CA66Q2WF/);
  });

  it("rejects a transfer whose arguments do not match (Address, Address, i128)", () => {
    const rejection = expectRejected(
      attributeTransaction(
        buildTx({
          operations: [
            {
              type: "invoke_host_function",
              parameters: invokeParams({ dropAmount: true }),
            },
          ],
        }),
        config,
      ),
    );
    assert.equal(rejection.reason, "inner_op_not_transfer");
  });

  it("rejects a fee-bumped transaction with no invoke_contract operation", () => {
    const rejection = expectRejected(
      attributeTransaction(buildTx({ operations: [] }), config),
    );
    assert.equal(rejection.reason, "no_invoke_contract");
  });
});

describe("amount formatting", () => {
  it("renders base units as human decimals without trailing zeros", () => {
    assert.equal(toDecimalString(0n, 7), "0");
    assert.equal(toDecimalString(1n, 7), "0.0000001");
    assert.equal(toDecimalString(1000n, 7), "0.0001");
    assert.equal(toDecimalString(10_000_000n, 7), "1");
    assert.equal(toDecimalString(12_345_678n, 7), "1.2345678");
    assert.equal(toDecimalString(-1n, 7), "-0.0000001");
    assert.equal(toDecimalString(123n, 0), "123");
  });

  it("round-trips through toBaseUnits", () => {
    for (const [amount, decimals] of [
      ["0.0001", 7],
      ["1.2345678", 7],
      ["0", 7],
      ["45.4508", 7],
      ["-0.0000001", 7],
      ["123", 0],
    ] as const) {
      const base = toBaseUnits(amount, decimals);
      assert.equal(toDecimalString(base, decimals), amount, `round-trip failed for ${amount}`);
    }
  });

  it("rejects malformed amounts instead of coercing them", () => {
    assert.throws(() => toBaseUnits("abc", 7), TypeError);
    assert.throws(() => toBaseUnits("1.2.3", 7), TypeError);
    assert.throws(() => toBaseUnits("", 7), TypeError);
    // more precision than the asset carries
    assert.throws(() => toBaseUnits("0.00000001", 7), TypeError);
  });
});

describe("ScVal decoding", () => {
  it("round-trips symbols and addresses", () => {
    assert.equal(
      decodeSymbol(xdr.ScVal.scvSymbol("transfer").toXdr("base64")),
      "transfer",
    );
    assert.equal(decodeAddress(scValAddress(USDC_TESTNET)), USDC_TESTNET);
  });

  it("returns null on the wrong ScVal type instead of guessing", () => {
    assert.equal(decodeSymbol(scValAddress(USDC_TESTNET)), null);
    assert.equal(decodeAddress(xdr.ScVal.scvSymbol("transfer").toXdr("base64")), null);
  });

  it("returns null on malformed input", () => {
    assert.equal(decodeAddress("not-base64!!"), null);
    assert.equal(decodeSymbol(""), null);
  });
});

/* --------------------------------------------------------------------------
 * A real operation recorded from Horizon, not synthesised. It proves the
 * decoder handles production payloads, and that the predicate refuses to claim
 * a correctly-shaped transfer submitted by someone who is not a facilitator.
 * ------------------------------------------------------------------------ */

interface SacTransferFixture {
  transaction: {
    hash: string;
    network: "stellar:testnet";
    ledger: number;
    closedAt: string;
    successful: boolean;
    sourceAccount: string;
    feeAccount: string;
    feeBump: boolean;
    envelopeXdr: string;
    operations: Array<{
      type: string;
      function?: string;
      parameters: Array<{ type: string; value: string }>;
      asset_balance_changes?: unknown[];
    }>;
  };
}

describe("a real recorded SAC transfer operation", () => {
  const { transaction } = loadFixture<SacTransferFixture>(
    "testnet-sac-transfer-operation.json",
  );

  it("is an InvokeContract carrying contract, function, from, to and amount", () => {
    const op = transaction.operations[0];
    assert.ok(op, "fixture must contain an operation");
    assert.equal(op.type, "invoke_host_function");
    assert.equal(op.function, "HostFunctionTypeHostFunctionTypeInvokeContract");
    assert.ok(
      op.parameters.length >= 5,
      `expected at least 5 parameters (contract, function, from, to, amount), got ${op.parameters.length}`,
    );
  });

  it("decodes to transfer() on the USDC SAC", () => {
    const op = transaction.operations[0];
    if (!op) throw new Error("missing operation");

    const [contractArg, fnArg, fromArg, toArg] = op.parameters;
    if (!contractArg || !fnArg || !fromArg || !toArg) throw new Error("missing parameters");

    assert.equal(decodeAddress(contractArg.value), USDC_TESTNET);
    assert.equal(decodeSymbol(fnArg.value), "transfer");
    assert.match(decodeAddress(fromArg.value) ?? "", /^G/);
    assert.match(decodeAddress(toArg.value) ?? "", /^G/);
  });

  it("stays unattributed because its fee account is not a facilitator signer", () => {
    // The whole point: the shape matches, the submitter does not. A predicate
    // that attributed this would be inventing a settlement.
    assert.ok(
      !config.signers.has(transaction.feeAccount),
      "this test only means something while the fee account is unknown to us",
    );

    const outcome = attributeTransaction(
      transaction as unknown as ObservedTransaction,
      config,
    );
    assert.equal(outcome.kind, "ignored");
  });
});

describe("parseEnvelope", () => {
  it("derives the fee account and channel account from documented envelope_xdr", () => {
    const { transaction } = loadFixture<SacTransferFixture>(
      "testnet-sac-transfer-operation.json",
    );

    const summary = parseEnvelope(transaction.envelopeXdr, "stellar:testnet");

    assert.equal(summary.feeBump, true);
    // The documented field must agree with Horizon's undocumented convenience field.
    assert.equal(summary.feeAccount, transaction.feeAccount);
    assert.equal(summary.sourceAccount, transaction.sourceAccount);
  });

  it("throws EnvelopeParseError on a malformed envelope instead of guessing", () => {
    assert.throws(() => parseEnvelope("not-valid-xdr", "stellar:testnet"), EnvelopeParseError);
  });

  it("throws EnvelopeParseError for an unsupported network", () => {
    assert.throws(
      () => parseEnvelope("anything", "stellar:futurenet" as "stellar:testnet"),
      EnvelopeParseError,
    );
  });
});

