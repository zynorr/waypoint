import { Address, xdr } from "@stellar/stellar-sdk";

import type {
  Asset,
  Network,
  RejectReason,
  RejectedCandidate,
  Settlement,
} from "./types.ts";

/**
 * The attribution predicate.
 *
 * ## The rule
 *
 * A transaction is an x402 settlement when **all** of the following hold:
 *
 *   1. a known facilitator signer submitted it, as either the fee-bump fee
 *      account (production, many channel accounts) or the transaction source
 *      (single-signer fallback — no fee bump);
 *   2. it succeeded;
 *   3. one of its operations invokes `transfer` on an allowlisted SEP-41 token
 *      contract, with arguments matching `transfer(from: Address, to: Address,
 *      amount: i128)`.
 *
 * ## Why clause 3 exists
 *
 * Clause 1 alone over-counts. A live facilitator's fee account also sponsors
 * unrelated applications, so a fee-bumped transaction is not evidence of a
 * payment by itself. `fixtures/current-seed-false-positive.json` is exactly
 * that case: fee-bumped by the published facilitator signer, invoking a
 * function called `current_seed` on a non-token contract. Filtering on the fee
 * account alone would invent a payment that never happened.
 *
 * ## Known limitation
 *
 * This path reads Horizon, which does not expose the Soroban authorization
 * tree. We verify *what was invoked*, not *who authorised it*. Closing that gap
 * needs an RPC verifier that decodes `SorobanAuthorizationEntry` from the
 * transaction meta; until then there is no reason code for it, because no check
 * runs.
 */

export interface ObservedOperation {
  /** Horizon operation type, e.g. "invoke_host_function". */
  type: string;
  /** Base64 `ScVal`s in call order: [0]=contract, [1]=function, [2..]=arguments. */
  parameters: Array<{ type: string; value: string }>;
}

export interface ObservedTransaction {
  hash: string;
  network: Network;
  ledger: number;
  /** ISO 8601 close time. */
  closedAt: string;
  successful: boolean;
  sourceAccount: string;
  /** Equals `sourceAccount` on non-fee-bump transactions. */
  feeAccount: string;
  feeBump: boolean;
  operations: ObservedOperation[];
}

export interface AttributionConfig {
  network: Network;
  /** fee/source account -> facilitator display name. Sourced from `/supported`. */
  signers: ReadonlyMap<string, string>;
  /** SEP-41 contract address -> asset. */
  tokens: ReadonlyMap<string, Asset>;
}

export type AttributionOutcome =
  /** Never touched a facilitator. Not our business; do not store. */
  | { kind: "ignored"; reason: "facilitator_not_involved" }
  /** A facilitator touched it and it is not a payment. Store it — audits need it. */
  | { kind: "rejected"; rejection: RejectedCandidate }
  | { kind: "settlement"; settlement: Settlement };

/* ---------------------------------------------------------------- ScVal decoding */

function scValFromBase64(b64: string): xdr.ScVal | null {
  try {
    return xdr.ScVal.fromXdr(b64, "base64");
  } catch {
    return null;
  }
}

/**
 * Decode a symbol `ScVal` (function name, asset code, event topic).
 * Returns null on any other variant rather than coercing — a caller asking for
 * a symbol and getting an address back has a bug, not a fallback case.
 */
export function decodeSymbol(b64: string): string | null {
  const scv = scValFromBase64(b64);
  if (scv === null || scv.type !== "scvSymbol") return null;
  try {
    return scv.sym.toString();
  } catch {
    return null;
  }
}

/** Decode an address `ScVal` to strkey form (`G...` account or `C...` contract). */
export function decodeAddress(b64: string): string | null {
  const scv = scValFromBase64(b64);
  if (scv === null || scv.type !== "scvAddress") return null;
  try {
    return Address.fromScVal(scv).toString();
  } catch {
    return null;
  }
}

/** Decode an i128 `ScVal` to a signed bigint. */
export function decodeI128(b64: string): bigint | null {
  const scv = scValFromBase64(b64);
  if (scv === null || scv.type !== "scvI128") return null;
  try {
    // Int128Parts is `{ hi: int64, lo: uint64 }`, both native bigint in SDK 17.
    return (scv.i128.hi << 64n) + scv.i128.lo;
  } catch {
    return null;
  }
}

/** Render a base-unit integer as a human decimal string. */
export function toDecimalString(value: bigint, decimals: number): string {
  if (decimals <= 0) return value.toString();
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  const rendered = frac.length > 0 ? `${whole}.${frac}` : `${whole}`;
  return negative ? `-${rendered}` : rendered;
}

/**
 * Parse a human decimal string back into base units, so totals can be summed as
 * integers instead of floats. Throws rather than guessing on malformed input.
 */
export function toBaseUnits(value: string, decimals: number): bigint {
  const trimmed = value.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new TypeError(`not a decimal amount: ${JSON.stringify(value)}`);
  }

  const negative = trimmed.startsWith("-");
  const digits = negative ? trimmed.slice(1) : trimmed;
  const parts = digits.split(".");
  const whole = parts[0] ?? "0";
  const frac = parts[1] ?? "";

  if (frac.length > decimals) {
    throw new TypeError(
      `amount ${JSON.stringify(value)} has more fractional digits than the asset's ${decimals}`,
    );
  }

  const padded = frac.padEnd(decimals, "0");
  const magnitude = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(padded === "" ? "0" : padded);
  return negative ? -magnitude : magnitude;
}

/* ------------------------------------------------------------------ the predicate */

interface DecodedInvocation {
  contract: string;
  fn: string;
  op: ObservedOperation;
}

function decodeInvocation(op: ObservedOperation): DecodedInvocation | null {
  const contractArg = op.parameters[0];
  const fnArg = op.parameters[1];
  if (!contractArg || !fnArg) return null;

  const contract = decodeAddress(contractArg.value);
  const fn = decodeSymbol(fnArg.value);
  if (contract === null || fn === null) return null;

  return { contract, fn, op };
}

export function attributeTransaction(
  tx: ObservedTransaction,
  cfg: AttributionConfig,
): AttributionOutcome {
  // A transaction from another network cannot be judged against these signers
  // or tokens. Ignore rather than guess.
  if (tx.network !== cfg.network) {
    return { kind: "ignored", reason: "facilitator_not_involved" };
  }

  /* --- clause 1: did a known facilitator submit this? ---------------------- */
  const signerAccount = tx.feeBump ? tx.feeAccount : tx.sourceAccount;
  const facilitatorName = cfg.signers.get(signerAccount);

  if (facilitatorName === undefined) {
    return { kind: "ignored", reason: "facilitator_not_involved" };
  }

  const reject = (reason: RejectReason, detail: string): AttributionOutcome => ({
    kind: "rejected",
    rejection: {
      txHash: tx.hash,
      network: tx.network,
      observedAt: tx.closedAt,
      facilitatorName,
      feeAccount: signerAccount,
      reason,
      detail,
    },
  });

  /* --- clause 2: did it succeed? ------------------------------------------ */
  if (!tx.successful) {
    return reject("failed_transaction", "transaction failed; nothing settled");
  }

  /* --- clause 3: is it a SEP-41 transfer on a token we know? --------------- */
  const invocations = tx.operations
    .filter((op) => op.type === "invoke_host_function")
    .map(decodeInvocation)
    .filter((d): d is DecodedInvocation => d !== null);

  if (invocations.length === 0) {
    return reject(
      "no_invoke_contract",
      tx.operations.length === 0
        ? "transaction carries no operations"
        : "no decodable invoke_host_function operation",
    );
  }

  const transferCall = invocations.find(
    (d) => d.fn === "transfer" && cfg.tokens.has(d.contract),
  );

  if (transferCall === undefined) {
    const transferElsewhere = invocations.find((d) => d.fn === "transfer");
    if (transferElsewhere !== undefined) {
      return reject(
        "not_sep41_contract",
        `transfer invoked on ${transferElsewhere.contract}, which is not an allowlisted SEP-41 token`,
      );
    }
    const called = invocations.map((d) => `${d.fn} on ${d.contract}`).join("; ");
    return reject(
      "inner_op_not_transfer",
      `invoked ${called}, not transfer on an allowlisted token`,
    );
  }

  /* --- build the settlement ---------------------------------------------- */
  const asset = cfg.tokens.get(transferCall.contract);
  if (asset === undefined) {
    // Unreachable: `transferCall` was selected using this same map.
    return reject("not_sep41_contract", `no asset for ${transferCall.contract}`);
  }

  const [, , fromArg, toArg, amountArg] = transferCall.op.parameters;

  const from = fromArg ? decodeAddress(fromArg.value) : null;
  const to = toArg ? decodeAddress(toArg.value) : null;
  const rawAmount = amountArg ? decodeI128(amountArg.value) : null;

  // A SEP-41 `transfer` has exactly `(from: Address, to: Address, amount: i128)`.
  // If the arguments do not decode to that shape it is not a standard transfer,
  // and we must not record a payment with invented fields.
  if (from === null || to === null || rawAmount === null) {
    return reject(
      "inner_op_not_transfer",
      `transfer on ${transferCall.contract} has arguments that do not match (Address, Address, i128)`,
    );
  }

  return {
    kind: "settlement",
    settlement: {
      txHash: tx.hash,
      network: tx.network,
      ledger: tx.ledger,
      closedAt: tx.closedAt,
      facilitator: { name: facilitatorName, feeAccount: signerAccount },
      channelSource: tx.sourceAccount,
      amount: toDecimalString(rawAmount, asset.decimals),
      asset,
      from,
      to,
      // Joining a settlement to a registry seller is a separate step (by payTo
      // address). `null` is a legitimate and common outcome; the UI renders it
      // as `unattributed`.
      sellerId: null,
      confidence: "confirmed",
      evidence: {
        feeBump: tx.feeBump,
        innerFunction: "transfer",
        contractId: asset.contract,
        signerMatched: true,
      },
    },
  };
}
