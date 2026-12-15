import type { SellerStatus } from "@waypoint/core";

/**
 * Seller status is derived, not asserted.
 *
 * The landing page claims a seller decays from `verified` to `stale` to
 * `unreachable` when it stops answering. That is only honest if something
 * actually re-probes it and something else actually applies the decay. This
 * module is the second half; `scripts/probe.ts --watch` is the first.
 *
 * Thresholds are expressed in time since the last confirmed probe, so they hold
 * whether probes run every minute or once a day.
 */

export interface StatusThresholds {
  /** A confirmed probe inside this window keeps a seller `verified`. */
  verifiedWithinMs: number;
  /** Inside this window it is `stale`. Beyond it, `unreachable`. */
  staleWithinMs: number;
}

/** Defaults sized for a 5-minute probe interval. */
export const DEFAULT_THRESHOLDS: StatusThresholds = {
  verifiedWithinMs: 15 * 60 * 1000, // 3 missed probes
  staleWithinMs: 24 * 60 * 60 * 1000, // a day without a good answer
};

export interface StatusInput {
  /** ISO timestamp of the most recent probe that produced usable terms. */
  lastOkAt: string | null;
  /** Did the most recent probe reach the endpoint at all, regardless of terms? */
  latestReached: boolean;
  /** Has this seller ever answered with usable terms? */
  everOk: boolean;
  /** Epoch milliseconds. Injected so the rule is testable. */
  now: number;
}

export function deriveStatus(input: StatusInput, thresholds = DEFAULT_THRESHOLDS): SellerStatus {
  const { lastOkAt, latestReached, everOk, now } = input;

  if (!everOk) {
    // Never produced usable terms. Reaching the endpoint but returning an
    // unusable challenge is `pending` — a human should look. Failing to reach it
    // at all is `unreachable`.
    return latestReached ? "pending" : "unreachable";
  }

  if (lastOkAt === null) return "unreachable";

  const lastOk = Date.parse(lastOkAt);
  if (Number.isNaN(lastOk)) return "unreachable";

  const age = now - lastOk;
  if (age <= thresholds.verifiedWithinMs) return "verified";
  if (age <= thresholds.staleWithinMs) return "stale";
  return "unreachable";
}

export interface ProbeTally {
  probes: number;
  ok: number;
  ratio: number;
}

/** Uptime is a count of observations, so it can be re-derived and audited. */
export function ratioToUptime(tally: ProbeTally | null, window: "7d" | "30d"): {
  window: "7d" | "30d";
  probes: number;
  ok: number;
  ratio: number;
} | null {
  if (!tally || tally.probes === 0) return null;
  return {
    window,
    probes: tally.probes,
    ok: tally.ok,
    ratio: tally.ok / tally.probes,
  };
}
