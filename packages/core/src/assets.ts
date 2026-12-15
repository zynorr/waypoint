import type { Asset, Network } from "./types.ts";

/**
 * Canonical SEP-41 token contracts.
 *
 * These are protocol facts, not configuration: the Stellar x402 documentation
 * states the USDC contract per network, and attribution matches transfers by
 * contract address rather than by ticker. They live here so the ingest worker,
 * the probe worker and the API cannot drift apart — a duplicated contract
 * address is the kind of bug that produces plausible, wrong attribution.
 *
 * Source: developers.stellar.org/docs/build/apps/x402 (supported assets),
 * verified against chain 2026-12-12.
 */
export const USDC_TESTNET: Asset = {
  code: "USDC",
  contract: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  decimals: 7,
};

/**
 * The classic issuer behind the testnet USDC contract.
 *
 * Needed only to build a classic trustline (the buyer's funding script): the
 * SEP-41 contract is what x402 and attribution use. Stated in the same Stellar
 * docs table as the contract address.
 */
export const USDC_TESTNET_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

export const USDC_MAINNET: Asset = {
  code: "USDC",
  contract: "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
  decimals: 7,
};

/** The tokens attribution will consider, per network. */
export const ALLOWLISTED_TOKENS: Readonly<Record<Network, readonly Asset[]>> = {
  "stellar:testnet": [USDC_TESTNET],
  "stellar:mainnet": [USDC_MAINNET],
};

/** Contract address -> asset, for a given network. */
export function tokenMap(network: Network): Map<string, Asset> {
  const map = new Map<string, Asset>();
  for (const asset of ALLOWLISTED_TOKENS[network]) {
    map.set(asset.contract, asset);
  }
  return map;
}
