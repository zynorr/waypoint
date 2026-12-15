#!/usr/bin/env node
/**
 * Creates a funded testnet payer for the buyer loop.
 *
 *   npm run keypair --workspace @waypoint/buyer
 *
 * Does three things, all idempotent:
 *   1. generates an Ed25519 keypair and writes it to apps/buyer/.payer.key (gitignored)
 *   2. funds it with testnet XLM via Friendbot
 *   3. opens a USDC trustline, then buys a small amount of USDC on the testnet DEX
 *
 * Circle's faucet is reCAPTCHA-gated, so there is no scriptable way to get testnet
 * USDC from Circle. USDC is an ordinary Stellar asset though, so the DEX route
 * works with Friendbot's free XLM and needs no human step. The buy is bounded
 * (see `ensureUsdc`) — it crosses the best ask and stops, rather than resting an
 * order that could fill later at a different price.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Asset, Horizon, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";

import { USDC_TESTNET_ISSUER as USDC_ISSUER } from "@waypoint/core";

const HORIZON = "https://horizon-testnet.stellar.org";
const FRIENDBOT = "https://friendbot.stellar.org";
const KEY_FILE = path.resolve(import.meta.dirname, "..", ".payer.key");

function loadOrCreate(): Keypair {
  if (existsSync(KEY_FILE)) {
    const secret = readFileSync(KEY_FILE, "utf8").trim();
    if (secret !== "") return Keypair.fromSecret(secret);
  }
  const keypair = Keypair.random();
  writeFileSync(KEY_FILE, `${keypair.secret()}\n`, { encoding: "utf8", mode: 0o600 });
  return keypair;
}

async function fund(publicKey: string): Promise<void> {
  const server = new Horizon.Server(HORIZON);

  try {
    await server.loadAccount(publicKey);
    console.log(`[keypair] account already funded`);
    return;
  } catch {
    // Not found — fall through and ask Friendbot.
  }

  const res = await fetch(`${FRIENDBOT}/?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok && res.status !== 400) {
    // 400 usually means "already funded", which is fine.
    throw new Error(`friendbot returned HTTP ${res.status}`);
  }
  console.log(`[keypair] funded via Friendbot`);
}

async function ensureTrustline(keypair: Keypair): Promise<void> {
  const server = new Horizon.Server(HORIZON);
  const usdc = new Asset("USDC", USDC_ISSUER);

  const account = await server.loadAccount(keypair.publicKey());
  if (account.balances.some((b) => "asset_code" in b && b.asset_code === "USDC" && b.asset_issuer === USDC_ISSUER)) {
    console.log(`[keypair] USDC trustline already open`);
    return;
  }

  const tx = new TransactionBuilder(account, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(Operation.changeTrust({ asset: usdc }))
    .setTimeout(60)
    .build();

  tx.sign(keypair);
  await server.submitTransaction(tx);
  console.log(`[keypair] opened USDC trustline`);
}

/**
 * Acquires a little testnet USDC without Circle's faucet.
 *
 * The faucet is reCAPTCHA-gated, so it cannot be scripted. But USDC on Stellar
 * is an ordinary asset with an order book, and testnet XLM is free from
 * Friendbot — so the script buys what it needs on the testnet DEX instead of
 * asking a human to click a captcha.
 *
 * Bounded on purpose: it spends at most MAX_SPEND_XLM and crosses the best ask
 * by a small margin so the offer fills rather than resting.
 */
const MAX_SPEND_XLM = 20;

async function ensureUsdc(keypair: Keypair): Promise<void> {
  const server = new Horizon.Server(HORIZON);
  const usdc = new Asset("USDC", USDC_ISSUER);

  const before = await server.loadAccount(keypair.publicKey());
  const held = before.balances.find(
    (b) => "asset_code" in b && b.asset_code === "USDC" && b.asset_issuer === USDC_ISSUER,
  );
  if (held && "balance" in held && Number(held.balance) > 0) {
    console.log(`[keypair] already holds ${held.balance} USDC`);
    return;
  }

  const book = await server.orderbook(usdc, Asset.native()).call();
  const bestAsk = book.asks[0];
  if (!bestAsk) {
    console.log(`[keypair] no USDC asks on the testnet DEX — the faucet is the only route`);
    return;
  }

  // price is XLM per USDC. Cross slightly so the offer does not rest unfilled.
  const crossingPrice = (Number(bestAsk.price) * 1.02).toFixed(7);
  const buyAmount = (MAX_SPEND_XLM / Number(crossingPrice)).toFixed(7);
  console.log(
    `[keypair] best ask ${bestAsk.price} XLM/USDC — buying up to ${buyAmount} USDC at ${crossingPrice}`,
  );

  const account = await server.loadAccount(keypair.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.manageBuyOffer({
        selling: Asset.native(),
        buying: usdc,
        buyAmount,
        price: crossingPrice,
        offerId: "0",
      }),
    )
    .setTimeout(60)
    .build();

  tx.sign(keypair);
  await server.submitTransaction(tx);
  console.log(`[keypair] bought USDC on the testnet DEX`);
}

async function main(): Promise<void> {
  const keypair = loadOrCreate();
  const address = keypair.publicKey();

  await fund(address);
  await ensureTrustline(keypair);
  await ensureUsdc(keypair);

  console.log("");
  console.log(`address: ${address}`);
  console.log(`secret:  stored in ${KEY_FILE} (gitignored — never commit it)`);

  const server = new Horizon.Server(HORIZON);
  const account = await server.loadAccount(address);
  const usdc = account.balances.find(
    (b) => "asset_code" in b && b.asset_code === "USDC" && b.asset_issuer === USDC_ISSUER,
  );
  const xlm = account.balances.find((b) => b.asset_type === "native");

  console.log("");
  console.log(`XLM:  ${xlm && "balance" in xlm ? xlm.balance : "?"}`);
  console.log(`USDC: ${usdc && "balance" in usdc ? usdc.balance : "0"}`);

  if (!usdc || !("balance" in usdc) || Number(usdc.balance) === 0) {
    console.log("");
    console.log("USDC is still zero. Circle's faucet is reCAPTCHA-gated, so this needs one");
    console.log("manual step — there is no scriptable way to do it:");
    console.log("");
    console.log("  1. open https://faucet.circle.com");
    console.log("  2. select Stellar -> Testnet");
    console.log(`  3. paste the address above: ${address}`);
    console.log("  4. request, then re-run this script to confirm the balance");
    console.log("");
    console.log("0.001 USDC is enough for one weather call.");
  }
}

await main();
