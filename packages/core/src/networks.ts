import type { Network } from "./types.ts";

/**
 * x402's own network identifiers are not ours.
 *
 * From the Stellar x402 Seller and Agent Guide (docs/api-notes.md §6):
 * mainnet is **`stellar:pubnet`**, not `stellar:mainnet`. Our wire types keep a
 * single vocabulary for the UI; this module is the only place that translates
 * across the protocol boundary.
 */
export type X402NetworkId = "stellar:testnet" | "stellar:pubnet";

export function toX402NetworkId(network: Network): X402NetworkId {
  return network === "stellar:mainnet" ? "stellar:pubnet" : "stellar:testnet";
}

/** Returns null for any id we do not model, rather than coercing it. */
export function fromX402NetworkId(id: string): Network | null {
  if (id === "stellar:testnet") return "stellar:testnet";
  if (id === "stellar:pubnet") return "stellar:mainnet";
  return null;
}
