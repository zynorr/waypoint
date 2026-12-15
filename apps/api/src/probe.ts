import { fromX402NetworkId } from "@waypoint/core";
import type { Network, ProbeResult, Seller } from "@waypoint/core";

/**
 * Probing one endpoint.
 *
 * The 402 body is stored **verbatim**. I could not obtain a canonical example of
 * the payload from the docs (see docs/api-notes.md §6), so the extractor below
 * only reads fields it recognises and refuses to mark anything `verified` unless
 * it recovered network, payTo, asset contract and amount.
 *
 * `pending` means "it answered 402 but the challenge did not give us complete
 * terms" — deliberately distinct from `unreachable`, because the endpoint *was*
 * reached.
 */

export interface ProbeTerms {
  network: Network;
  payTo: string;
  assetContract: string;
  /** Base units, as the challenge states them. */
  amountRaw: string;
}

export interface ProbeOutcome {
  status: Seller["status"];
  probe: ProbeResult;
  /** The seller's 402 body, unmodified. Evidence, not a summary. */
  raw: string | null;
  terms: ProbeTerms | null;
}

export interface ProbeOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface AcceptEntry {
  scheme?: unknown;
  network?: unknown;
  payTo?: unknown;
  asset?: unknown;
  amount?: unknown;
  maxAmountRequired?: unknown;
  extra?: { asset?: unknown };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function pick(x402: AcceptEntry): ProbeTerms | null {
  const network = asString(x402.network);
  const payTo = asString(x402.payTo);
  const assetContract = asString(x402.asset) ?? asString(x402.extra?.asset ?? null);
  // `amount` is the x402 v2 field, and the Stellar `exact` scheme is v2-only.
  // `maxAmountRequired` is the v1 spelling; it is accepted as a fallback for
  // tolerance but never preferred, so a resource advertising both is read the
  // way the current spec defines it.
  const amountRaw = asString(x402.amount) ?? asString(x402.maxAmountRequired);

  if (!network || !payTo || !assetContract || !amountRaw) return null;
  if (x402.scheme !== "exact") return null;

  const mapped = fromX402NetworkId(network);
  if (mapped === null) return null;
  if (!/^\d+$/.test(amountRaw)) return null;
  if (!payTo.startsWith("G") && !payTo.startsWith("C")) return null;
  if (!assetContract.startsWith("C")) return null;

  return { network: mapped, payTo, assetContract, amountRaw };
}

export async function probeEndpoint(
  endpoint: string,
  options: ProbeOptions = {},
): Promise<ProbeOutcome> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 8_000;
  const probedAt = new Date().toISOString();
  const started = performance.now();

  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "unreachable",
      raw: null,
      terms: null,
      probe: {
        probedAt,
        httpStatus: 0,
        latencyMs: Math.round(performance.now() - started),
        challengeValid: false,
        error: message,
      },
    };
  }

  const latencyMs = Math.round(performance.now() - started);
  const text = await response.text().catch(() => "");

  if (response.status !== 402) {
    // Reached, but not payable. `pending` rather than `unreachable`: the endpoint
    // answered, so "unreachable" would misdescribe it, and the registry derives
    // status the same way (`status.ts`). A 404/405 is a human-fixable problem.
    return {
      status: "pending",
      raw: text || null,
      terms: null,
      probe: {
        probedAt,
        httpStatus: response.status,
        latencyMs,
        challengeValid: false,
        error: `expected HTTP 402, got ${response.status}`,
      },
    };
  }

  let body: unknown;
  let challengeText = text;
  let challengeSource: "header" | "body" = "body";

  // The challenge may arrive base64-encoded in a `Payment-Required` header
  // rather than in the body — which is what the x402 v2 flow specifies, and what
  // both live sellers we probed actually do. Verified 2026-12-12 against
  // https://paid-price-api.vercel.app/price/xlm and
  // https://demo.rail402.dev/weather: a JSON body of `{}` with the terms in this
  // header. Reading only the body would find nothing.
  //
  // `Buffer.from(..., "base64")` never throws on bad input — it silently drops
  // invalid characters — so the header is only trusted once it parses as JSON.
  const headerChallenge = response.headers.get("payment-required");
  if (headerChallenge !== null && headerChallenge.length > 0) {
    const decoded = Buffer.from(headerChallenge, "base64").toString("utf8");
    if (decoded.trim().startsWith("{")) {
      challengeText = decoded;
      challengeSource = "header";
    }
  }

  try {
    body = JSON.parse(challengeText);
  } catch {
    return {
      status: "pending",
      raw: challengeText || null,
      terms: null,
      probe: {
        probedAt,
        httpStatus: 402,
        latencyMs,
        challengeValid: false,
        challengeSource,
        error: `402 challenge in the ${challengeSource} was not JSON`,
      },
    };
  }

  const accepts = (body as { accepts?: unknown }).accepts;
  if (!Array.isArray(accepts) || accepts.length === 0) {
    return {
      status: "pending",
      raw: challengeText,
      terms: null,
      probe: {
        probedAt,
        httpStatus: 402,
        latencyMs,
        challengeValid: false,
        challengeSource,
        error: `402 challenge in the ${challengeSource} has no accepts[] array`,
      },
    };
  }

  const terms = accepts
    .map((entry) => pick((entry ?? {}) as AcceptEntry))
    .find((candidate): candidate is ProbeTerms => candidate !== null);

  if (!terms) {
    return {
      status: "pending",
      raw: challengeText,
      terms: null,
      probe: {
        probedAt,
        httpStatus: 402,
        latencyMs,
        challengeValid: false,
        challengeSource,
        error:
          "no accepts[] entry offered a Stellar `exact` challenge with network, payTo, asset and amount",
      },
    };
  }

  return {
    status: "verified",
    raw: challengeText,
    terms,
    probe: { probedAt, httpStatus: 402, latencyMs, challengeValid: true, challengeSource },
  };
}
