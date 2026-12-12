import type { Network } from "./types.ts";
import { toX402NetworkId } from "./networks.ts";

/**
 * Facilitator signer discovery.
 *
 * Attribution starts from a published fact, not a guess: every x402 facilitator
 * exposes the accounts it settles from at `/supported`, under
 * `signers[<network>]`. Those addresses are the root of the predicate in
 * `attribution.ts`, so they are fetched at runtime and never hardcoded — if a
 * facilitator rotates or adds channel accounts, discovery picks it up.
 */

export interface FacilitatorConfig {
  /** Display name, surfaced in the UI next to each settlement. */
  name: string;
  /** Base URL, e.g. `https://channels.openzeppelin.com/x402/testnet`. */
  url: string;
  network: Network;
  /** Most facilitators require a bearer token on `/supported`. */
  apiKey?: string;
}

export interface SignerDiscovery {
  facilitator: string;
  network: Network;
  signers: string[];
  /** ISO 8601. */
  fetchedAt: string;
  /** The URL that produced this, kept so a reviewer can re-run it. */
  source: string;
}

interface SupportedResponse {
  kinds?: unknown[];
  signers?: Record<string, string[] | undefined>;
}

export interface DiscoveryFailure {
  facilitator: string;
  source: string;
  error: string;
}

export class SignerDiscoveryError extends Error {
  readonly source: string;

  constructor(message: string, source: string) {
    super(message);
    this.name = "SignerDiscoveryError";
    this.source = source;
  }
}

function normaliseBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export async function discoverSigners(
  cfg: FacilitatorConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SignerDiscovery> {
  const source = `${normaliseBaseUrl(cfg.url)}/supported`;

  const headers: Record<string, string> = { accept: "application/json" };
  if (cfg.apiKey !== undefined && cfg.apiKey.length > 0) {
    headers.authorization = `Bearer ${cfg.apiKey}`;
  }

  const response = await fetchImpl(source, { headers });

  if (response.status === 401) {
    throw new SignerDiscoveryError(
      `${cfg.name}: /supported returned 401 Unauthorized. An API key is required. ` +
        `Testnet keys need no authentication: curl -X POST https://channels.openzeppelin.com/testnet/gen`,
      source,
    );
  }
  if (!response.ok) {
    throw new SignerDiscoveryError(
      `${cfg.name}: /supported returned HTTP ${response.status}`,
      source,
    );
  }

  const body = (await response.json()) as SupportedResponse;
  // The facilitator keys its signers by x402's network id, which is
  // `stellar:pubnet` on mainnet. Looking up cfg.network directly would silently
  // find nothing on mainnet.
  //
  // Some facilitators publish a wildcard `stellar:*` key covering every Stellar
  // network instead — Rail402 does this with 25+ signers. Verified 2026-12-12.
  const networkId = toX402NetworkId(cfg.network);
  const published = body.signers?.[networkId] ?? body.signers?.["stellar:*"];

  if (!Array.isArray(published) || published.length === 0) {
    throw new SignerDiscoveryError(
      `${cfg.name}: /supported published no signers for ${networkId} (and no stellar:* wildcard)`,
      source,
    );
  }

  for (const signer of published) {
    if (typeof signer !== "string" || !signer.startsWith("G")) {
      throw new SignerDiscoveryError(
        `${cfg.name}: /supported published a malformed signer: ${String(signer)}`,
        source,
      );
    }
  }

  return {
    facilitator: cfg.name,
    network: cfg.network,
    signers: [...published],
    fetchedAt: new Date().toISOString(),
    source,
  };
}

/**
 * Collapse discoveries into the `account -> facilitator` map the predicate
 * expects. If two facilitators claim the same signer the first wins; that is a
 * genuine ambiguity and should be resolved by the operator, not guessed at.
 */
export function buildSignerMap(
  discoveries: readonly SignerDiscovery[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const discovery of discoveries) {
    for (const signer of discovery.signers) {
      if (!map.has(signer)) {
        map.set(signer, discovery.facilitator);
      }
    }
  }
  return map;
}

/** Discover every configured facilitator, keeping partial results. */
export async function discoverAll(
  configs: readonly FacilitatorConfig[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ discoveries: SignerDiscovery[]; failures: DiscoveryFailure[] }> {
  const discoveries: SignerDiscovery[] = [];
  const failures: DiscoveryFailure[] = [];

  for (const cfg of configs) {
    try {
      discoveries.push(await discoverSigners(cfg, fetchImpl));
    } catch (error) {
      failures.push({
        facilitator: cfg.name,
        source: `${normaliseBaseUrl(cfg.url)}/supported`,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { discoveries, failures };
}
