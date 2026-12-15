// The demo script. Narration drives the timing: each scene is held for exactly
// as long as its spoken line, so nothing drifts out of sync.
export const SCENES = [
  {
    id: "01",
    kind: "terminal",
    file: "term-challenge.txt",
    title: "A real x402 challenge",
    narration:
      "Stellar's x402 protocol lets a machine pay for an HTTP request. Here is a real seller on testnet. " +
      "Ask for the data and you get four oh two. The terms ride in a base64 header: one thousandth of a USDC, " +
      "to this account, on Stellar testnet. The protocol works. Everything around it does not.",
  },
  {
    id: "02",
    kind: "ui",
    path: "/",
    title: "The problem",
    narration:
      "An agent with a funded wallet cannot find which APIs accept payment, cannot compare prices, and cannot " +
      "tell a real seller from a dead one. And a seller cannot prove that anyone pays them. Every team in this " +
      "ecosystem built plumbing. Nobody built the market. So we built three things.",
  },
  {
    id: "03",
    kind: "ui",
    path: "/registry",
    title: "1. The registry",
    narration:
      "The first is a registry. Three sellers, and each is listed only because Waypoint probed it and got a real " +
      "four oh two with usable terms. There is no submission form. To test that, we imported seven endpoints from " +
      "a public catalog. Exactly one answered. A catalog entry is a claim. A probe is a verification.",
  },
  {
    id: "04",
    kind: "terminal",
    file: "term-predicate.txt",
    title: "2. Attribution",
    narration:
      "The second is a ledger, and attribution is the hard part. On Stellar a settlement looks like any token " +
      "transfer. Here the fee account matches a published facilitator signer, so the obvious filter calls it a " +
      "payment. But its inner operation invokes a function called current seed, on a contract that is not a token. " +
      "That filter invents money. The predicate rejects it, and keeps the rejection.",
  },
  {
    id: "05",
    kind: "ui",
    path: "/registry/rail402-weather",
    click: "Show the 402 challenge",
    title: "The proof",
    narration:
      "For every seller we keep the proof: the challenge that was actually returned, not our summary of it. We " +
      "learned that the hard way. Two live sellers return an empty body and put the terms in a header, so an " +
      "indexer reading only the body would call two working sellers broken. The dialog shows their bytes.",
  },
  {
    id: "06",
    kind: "terminal",
    file: "term-pay.txt",
    title: "3. The buyer",
    narration:
      "The third piece closes the loop. This is our buyer paying that seller. It reads the challenge, signs a " +
      "Soroban authorization for the transfer, and the facilitator settles it. Transaction fee six three five " +
      "eight seven. Then the ingest worker, with no cooperation from the seller, finds that payment again from " +
      "the chain alone.",
  },
  {
    id: "07",
    kind: "ui",
    path: "/settlements",
    title: "The ledger",
    narration:
      "Four settlements, attributed from the chain. One was paid by this repository, and it is marked ours. It is " +
      "the third distinct payer that seller has seen, so this is not self dealing. Every row opens to the " +
      "evidence: which facilitator, which signer matched, which contract was called.",
  },
  {
    id: "08",
    kind: "ui",
    path: "/settlements",
    click: "^Rejected",
    title: "What it refuses to count",
    narration:
      "And this is what the ledger refuses to count. Twenty five transactions, each with its reason. Twenty of " +
      "them are the same heartbeat, calling current seed. We show these because a filter you cannot audit is a " +
      "filter you have to trust, and we would rather you checked.",
  },
  {
    id: "09",
    kind: "terminal",
    file: "term-tests.txt",
    title: "Verification",
    narration:
      "Eighty five tests, five packages typechecked, and continuous integration that fails if a fixture loses its " +
      "source, or if that false positive quietly starts being counted. Live at waypoint seventy eight dot vercel " +
      "dot app. The registry, the ledger, and the reason to believe both.",
  },
];
