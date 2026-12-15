/**
 * Wire types for Waypoint.
 *
 * These are the contract shared with the UI (`apps/web`) and with the MCP
 * server. Changing a field here means changing it everywhere; the UI is built
 * against these exact names.
 */

export type Network = "stellar:testnet" | "stellar:mainnet";

export interface Asset {
  /** Token ticker, e.g. "USDC". Display only — never trust it alone. */
  code: string;
  /** SEP-41 contract address (C...). This is the identity we match on. */
  contract: string;
  /** Decimals of the on-chain amount. 7 on Stellar. */
  decimals: number;
}

export interface Paged<T> {
  items: T[];
  cursor: string | null;
}

/* ------------------------------------------------------------------ registry */

export type SellerStatus = "verified" | "stale" | "unreachable" | "pending";

export interface PriceQuote {
  /** Decimal string in human units, e.g. "0.001". Never base units. */
  amount: string;
  asset: Asset;
}

export interface ProbeChallenge {
  x402Version: number;
  scheme: "exact";
  network: Network;
  payTo: string;
  price: PriceQuote;
}

export interface ProbeResult {
  probedAt: string;
  httpStatus: number;
  latencyMs: number;
  challengeValid: boolean;
  /**
   * Where the 402 challenge was read from. Two live sellers verified on
   * 2026-12-12 both returned an empty JSON body and put the terms base64-encoded
   * in a `Payment-Required` header, so a probe must check both.
   */
  challengeSource?: "header" | "body";
  challenge?: ProbeChallenge;
  error?: string;
}

export interface Seller {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  category: string;
  network: Network;
  price: PriceQuote;
  payTo: string;
  scheme: "exact";
  x402Version: number;
  status: SellerStatus;
  latestProbe: ProbeResult | null;
  uptime: { window: "7d" | "30d"; probes: number; ok: number; ratio: number } | null;
  priceHistory: Array<{ observedAt: string; price: PriceQuote }>;
  settlements: {
    txCount: number;
    volumeByAsset: Array<{ asset: Asset; amount: string }>;
    uniquePayers: number;
    lastSettlementAt: string | null;
  };
  repoUrl?: string;
  docsUrl?: string;
  isSelf?: boolean;
}

/* --------------------------------------------------------------- settlements */

/**
 * `confirmed` — the fee/source account is a published facilitator signer AND
 *   the transaction carries a `transfer` invocation on an allowlisted SEP-41
 *   contract.
 * `heuristic` — the facilitator matched but attribution is inferred from a
 *   partial view (for example the operation could not be decoded). Rendered
 *   distinctly in the UI so the two are never conflated.
 */
export type Confidence = "confirmed" | "heuristic";

export interface Settlement {
  txHash: string;
  network: Network;
  ledger: number;
  closedAt: string;
  facilitator: { name: string; feeAccount: string };
  channelSource: string;
  amount: string;
  asset: Asset;
  from: string;
  to: string;
  sellerId: string | null;
  confidence: Confidence;
  evidence: {
    feeBump: boolean;
    innerFunction: "transfer";
    contractId: string;
    signerMatched: boolean;
  };
}

/* ------------------------------------------------------------------ rejected */

/**
 * Why a transaction that involved a facilitator was not counted as a payment.
 *
 * Every member here is emitted by `attributeTransaction` and exercised by a
 * test. There is deliberately no member for "the facilitator is unknown" — such
 * a transaction is `ignored`, not rejected, because it never touched anyone we
 * track. There is also no member for a missing authorization entry: Horizon
 * exposes no Soroban authorization tree, so no check ever runs. A verifier that
 * reads transaction meta would add its own reason at that point.
 */
export type RejectReason =
  | "failed_transaction"
  | "no_invoke_contract"
  | "inner_op_not_transfer"
  | "not_sep41_contract";

/**
 * A transaction that touched a facilitator but is not a payment.
 *
 * These are recorded on purpose. The product's claim is that its filter is
 * auditable, and an audit is only possible if the rejects are visible.
 */
export interface RejectedCandidate {
  txHash: string;
  network: Network;
  observedAt: string;
  facilitatorName: string;
  feeAccount: string;
  reason: RejectReason;
  detail: string;
}

/* --------------------------------------------------------------------- stats */

export interface NetworkStats {
  network: Network;
  window: "24h" | "7d" | "30d";
  settlements: number;
  volumeByAsset: Array<{ asset: Asset; amount: string }>;
  uniqueSellers: number;
  uniquePayers: number;
  facilitators: string[];
  rejected: number;
  asOf: string;
}
