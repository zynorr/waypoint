import { Networks, TransactionBuilder } from "@stellar/stellar-sdk";

import type { Network } from "./types.ts";

/**
 * Fee-bump structure, derived from the documented `envelope_xdr`.
 *
 * Horizon also returns `fee_account`, `fee_bump_transaction` and
 * `inner_transaction`, but **none of them appear in the documented Transaction
 * schema** — they are undocumented convenience fields that could change without
 * notice. `envelope_xdr` is documented, so this is where the structure is read
 * from. See `docs/api-notes.md` §2.
 *
 * Verified against testnet tx `f99a5c12…`: `feeSource` matches Horizon's
 * `fee_account` exactly.
 */

export interface EnvelopeSummary {
  /** True when the envelope is a fee-bump transaction. */
  feeBump: boolean;
  /**
   * The account that pays the network fee: the fee source of a fee bump, or the
   * transaction source otherwise. This is the account checked against the
   * facilitator's published signers.
   */
  feeAccount: string;
  /**
   * The account that originated the inner transaction. On a fee bump this is a
   * facilitator channel account; otherwise it equals `feeAccount`.
   */
  sourceAccount: string;
}

const PASSPHRASES: Record<Network, string> = {
  "stellar:testnet": Networks.TESTNET,
  "stellar:mainnet": Networks.PUBLIC,
};

export class EnvelopeParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EnvelopeParseError";
  }
}

export function parseEnvelope(envelopeXdr: string, network: Network): EnvelopeSummary {
  const passphrase = PASSPHRASES[network];
  if (passphrase === undefined) {
    throw new EnvelopeParseError(`unsupported network "${String(network)}"`);
  }

  let parsed: ReturnType<typeof TransactionBuilder.fromXDR>;
  try {
    parsed = TransactionBuilder.fromXDR(envelopeXdr, passphrase);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new EnvelopeParseError(`could not decode envelope_xdr: ${detail}`);
  }

  // Structural narrowing rather than `instanceof`, so this keeps working if the
  // SDK's class identity or union shape changes.
  const envelope: unknown = parsed;

  if (isFeeBumpView(envelope)) {
    return {
      feeBump: true,
      feeAccount: envelope.feeSource,
      sourceAccount: envelope.innerTransaction.source,
    };
  }

  if (isPlainView(envelope)) {
    return {
      feeBump: false,
      feeAccount: envelope.source,
      sourceAccount: envelope.source,
    };
  }

  throw new EnvelopeParseError(
    "decoded envelope has neither a fee-bump structure nor a transaction source",
  );
}

interface FeeBumpView {
  feeSource: string;
  innerTransaction: { source: string };
}

interface PlainView {
  source: string;
}

function isFeeBumpView(value: unknown): value is FeeBumpView {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<FeeBumpView>;
  return (
    typeof candidate.feeSource === "string" &&
    typeof candidate.innerTransaction === "object" &&
    candidate.innerTransaction !== null &&
    typeof candidate.innerTransaction.source === "string"
  );
}

function isPlainView(value: unknown): value is PlainView {
  if (typeof value !== "object" || value === null) return false;
  return typeof (value as Partial<PlainView>).source === "string";
}
