// ---------- shared ----------
export type Network = "stellar:testnet" | "stellar:mainnet";
export type AssetCode = "USDC" | "EURC" | "USDT0" | "PYUSD" | "XLM" | (string & {});

export interface Asset {
  code: AssetCode;
  contract: string; // SEP-41 contract address, C...
  decimals: number; // 7 on Stellar
}

export interface Paged<T> {
  items: T[];
  cursor: string | null;
}

// ---------- registry ----------
export type SellerStatus = "verified" | "stale" | "unreachable" | "pending";

export interface PriceQuote {
  amount: string; // decimal string, human units e.g. "0.001" — NEVER an integer of base units
  asset: Asset;
}

export interface ProbeChallenge {
  x402Version: number;
  scheme: "exact";
  network: Network;
  payTo: string;
  price: PriceQuote;
}

export type ChallengeSource = "header" | "body";

export interface ProbeResult {
  probedAt: string; // ISO 8601
  httpStatus: number; // 402 expected
  latencyMs: number;
  challengeValid: boolean;
  /** Where the challenge was read from. Both occur in the wild. */
  challengeSource?: ChallengeSource;
  /** The seller's 402 payload verbatim, whichever carrier it arrived on. */
  challengeRaw?: string | null;
  /** Waypoint's normalised view of the terms. Never presented as the raw body. */
  challenge?: ProbeChallenge;
  error?: string;
}

export interface Seller {
  id: string; // stable slug
  name: string;
  description: string; // 1-2 sentences, plain English
  endpoint: string; // absolute https URL that was probed
  category: string; // free text; UI renders as filter chips
  network: Network;
  price: PriceQuote;
  payTo: string; // G... address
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
  isSelf?: boolean; // true for Waypoint's own listing
  _mock?: boolean;
}

// ---------- settlements ----------
export type Confidence = "confirmed" | "heuristic";

export interface Settlement {
  txHash: string;
  network: Network;
  ledger: number;
  closedAt: string; // ISO 8601
  facilitator: { name: string; feeAccount: string };
  channelSource: string; // inner tx source account
  amount: string; // human units
  asset: Asset;
  from: string;
  to: string;
  sellerId: string | null; // null = unattributed (a real and common case)
  confidence: Confidence;
  evidence: {
    feeBump: boolean;
    innerFunction: "transfer";
    contractId: string; // SEP-41 token contract
    signerMatched: boolean;
  };
  _mock?: boolean;
}

// ---------- rejected (the honesty panel) ----------
// Mirrors RejectReason in @waypoint/core. Keep the two in step: a reason with no
// branch that emits it will rot into a lie.
export type RejectionReason =
  | "signer_not_known"
  | "failed_transaction"
  | "no_invoke_contract"
  | "inner_op_not_transfer"
  | "not_sep41_contract"
  | "no_auth_entry";

export interface RejectedCandidate {
  txHash: string;
  network: Network;
  observedAt: string;
  facilitatorName: string;
  feeAccount: string;
  reason: RejectionReason;
  detail: string; // e.g. "invoke_host_function → InvokeContract, fn param current_seed"
  _mock?: boolean;
}

// ---------- network stats ----------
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
  _mock?: boolean;
}

// ---------- query parameters ----------
export type SellerSort = "volume" | "price_asc" | "recent_probe" | "uptime";

export interface ListSellersParams {
  q?: string;
  category?: string[];
  network?: Network;
  asset?: AssetCode;
  maxPrice?: string;
  sort?: SellerSort;
  cursor?: string | null;
}

export interface ListSettlementsParams {
  network?: Network;
  sellerId?: string;
  asset?: AssetCode;
  cursor?: string | null;
}

export interface ListRejectedParams {
  network?: Network;
  cursor?: string | null;
}

export interface GetStatsParams {
  network?: Network;
  window?: "24h" | "7d" | "30d";
}

export type DevStateOverride =
  | "populated"
  | "loading"
  | "empty"
  | "error"
  | "stale"
  | "unreachable"
  | "partial";
