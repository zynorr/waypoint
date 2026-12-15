#!/usr/bin/env node
/**
 * The buyer half of the loop: find a seller, pay it over x402, get the data.
 *
 *   npm run pay --workspace @waypoint/buyer -- https://demo.rail402.dev/weather?city=Istanbul
 *
 * Uses the reference x402 client (@x402/fetch + @x402/stellar) rather than
 * re-implementing the payment payload. It signs a Soroban authorization entry
 * for the SEP-41 transfer, the seller's facilitator settles it, and the seller
 * serves the resource. The settlement transaction is printed so the claim
 * "one call to find, one call to pay" has a hash behind it.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";

const NETWORK = "stellar:testnet" as const;
const KEY_FILE = path.resolve(import.meta.dirname, "..", ".payer.key");
const target = process.argv[2] ?? "https://demo.rail402.dev/weather?city=Istanbul";

if (!existsSync(KEY_FILE)) {
  console.error(
    `[pay] no payer key at ${KEY_FILE}. Run "npm run keypair --workspace @waypoint/buyer" first.`,
  );
  process.exit(1);
}

const secret = readFileSync(KEY_FILE, "utf8").trim();
if (secret === "") {
  console.error(`[pay] ${KEY_FILE} is empty. Run the keypair script again.`);
  process.exit(1);
}

const signer = createEd25519Signer(secret, NETWORK);

/* --- 1. Read the challenge without paying, so the terms are on the record --- */

const challengeResponse = await fetch(target, { headers: { accept: "application/json" } });
const paymentRequired = challengeResponse.headers.get("payment-required");
console.log(`[pay] ${target}`);
console.log(`[pay] challenge: HTTP ${challengeResponse.status}`);

if (paymentRequired) {
  const decoded = Buffer.from(paymentRequired, "base64").toString("utf8");
  try {
    const parsed = JSON.parse(decoded) as {
      accepts?: Array<{ scheme?: string; network?: string; amount?: string; payTo?: string }>;
    };
    const accept = parsed.accepts?.[0];
    console.log(
      `[pay] terms: scheme=${accept?.scheme} network=${accept?.network} amount=${accept?.amount} payTo=${accept?.payTo}`,
    );
  } catch {
    console.log(`[pay] terms: (challenge was not JSON)`);
  }
}

if (challengeResponse.status !== 402) {
  console.error(`[pay] expected 402, got ${challengeResponse.status} — nothing to pay.`);
  process.exit(1);
}

/* ---------------------------------- 2. Pay --------------------------------- */

const fetchWithPayment = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: NETWORK, client: new ExactStellarScheme(signer) }],
});

console.log(`[pay] paying…`);
const response = await fetchWithPayment(target, {
  method: "GET",
  headers: { accept: "application/json" },
});

const body = await response.text();
console.log(`[pay] result: HTTP ${response.status} from ${response.url}`);

/* ------------------------- 3. Record what settled --------------------------- */

const receipt = response.headers.get("payment-response");
if (receipt) {
  const decoded = Buffer.from(receipt, "base64").toString("utf8");
  console.log(`[pay] payment-response: ${decoded}`);
} else {
  console.log(`[pay] no payment-response header`);
}

console.log(`[pay] body: ${body.slice(0, 600)}`);

if (!response.ok) {
  console.error(`[pay] payment did not produce the resource.`);
  process.exit(1);
}
