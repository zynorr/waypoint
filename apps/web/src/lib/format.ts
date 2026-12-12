import type { Network } from "./types";

function parseFiniteNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) {
    return null;
  }
  return num;
}

function maxFractionDigitsFor(num: number): number {
  const abs = Math.abs(num);
  if (abs === 0) return 2;
  if (abs < 0.0001) return 7;
  if (abs < 0.01) return 5;
  if (abs < 1) return 4;
  if (abs < 100) return 3;
  return 2;
}

/**
 * Formats a human-unit decimal amount alongside its asset code (e.g. "0.001 USDC").
 * Never renders a "$" prefix before a token amount.
 */
export function formatAmount(
  amount: string | null | undefined,
  assetCode: string | null | undefined
): string {
  const num = parseFiniteNumber(amount);
  if (num === null || !assetCode) {
    return "—";
  }
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigitsFor(num),
  }).format(num);
  return `${formatted} ${assetCode}`;
}

/**
 * Formats a volume figure, compacting values above 10,000 as "12.4K USDC".
 * Never renders a "$" prefix.
 */
export function formatCompactVolume(
  amount: string | null | undefined,
  assetCode: string | null | undefined
): string {
  const num = parseFiniteNumber(amount);
  if (num === null || !assetCode) {
    return "—";
  }
  if (Math.abs(num) > 10000) {
    const compact = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(num);
    return `${compact} ${assetCode}`;
  }
  return formatAmount(amount, assetCode);
}

/**
 * Truncates Stellar account or contract address: first 6 and last 5 chars (e.g. "GDTWXU…FHAD4").
 */
export function truncateAddress(address: string | null | undefined): string {
  if (!address) return "—";
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-5)}`;
}

/**
 * Truncates Stellar transaction hash: first 8 and last 6 chars (e.g. "5a097845…db6733").
 */
export function truncateHash(hash: string | null | undefined): string {
  if (!hash) return "—";
  if (hash.length <= 15) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

/**
 * Formats an ISO 8601 timestamp as a relative time string ("3m ago", "2h ago").
 */
export function formatRelativeTime(
  iso: string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!iso) return "—";
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return "—";

  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 45) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMonth = Math.floor(diffDay / 30);
  return `${diffMonth}mo ago`;
}

/**
 * Formats integer counts with grouping ("1,284") and returns "—" for missing values.
 */
export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatUptimeRatio(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) {
    return "—";
  }
  const pct = ratio * 100;
  return `${pct.toFixed(1)}%`;
}

export function networkSegment(network: Network): "testnet" | "public" {
  return network === "stellar:mainnet" ? "public" : "testnet";
}

export function networkLabel(network: Network): "Testnet" | "Mainnet" {
  return network === "stellar:mainnet" ? "Mainnet" : "Testnet";
}

export function stellarExpertTxUrl(network: Network, hash: string): string {
  return `https://stellar.expert/explorer/${networkSegment(network)}/tx/${hash}`;
}

export function stellarExpertContractUrl(network: Network, contractId: string): string {
  return `https://stellar.expert/explorer/${networkSegment(network)}/contract/${contractId}`;
}

export function stellarExpertAccountUrl(network: Network, accountId: string): string {
  return `https://stellar.expert/explorer/${networkSegment(network)}/account/${accountId}`;
}
