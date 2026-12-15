/**
 * Registry identity.
 *
 * A seller is identified by its payout address, because that is what settlements
 * join on. Catalogs do not respect that: Rail402's Bazaar listed both
 * `demo.rail402.dev/weather` and `demo.rail402.dev/weather?city=Istanbul`, which
 * resolved to the same `payTo`. Left alone, one seller occupies two cards and
 * the registry's seller count overstates how much of the market it covers.
 *
 * Collapsing happens at read time rather than at import, so the duplicate stays
 * visible to the probe (it is still a real catalog entry) while the registry
 * shows one listing per payout address.
 */
export function collapseByPayout<T>(
  items: readonly T[],
  payToOf: (item: T) => string,
  weightOf: (item: T) => number,
): T[] {
  const best = new Map<string, T>();
  for (const item of items) {
    const key = payToOf(item);
    const existing = best.get(key);
    // Keep the listing that has attracted more attributed settlements. A tie
    // keeps the first one seen, so the result is stable for a given input order.
    if (existing === undefined || weightOf(item) > weightOf(existing)) {
      best.set(key, item);
    }
  }
  return [...best.values()];
}
