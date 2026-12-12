import React from "react";
import type { ChallengeSource, ProbeChallenge } from "../lib/types";
import { CodeBlock } from "./CodeBlock";
import { Dialog } from "./ui/Dialog";

/**
 * Shows what the seller actually returned.
 *
 * `challengeRaw` is preferred because it is the seller's own bytes. Both live
 * sellers verified on 2026-12-12 put the terms base64-encoded in a
 * `Payment-Required` header and returned an empty body, so labelling our
 * normalised summary as "the body" would be a lie in the one place this product
 * cannot afford one.
 */
export function ChallengeDialog({
  open,
  onClose,
  sellerName,
  probedAt,
  challenge,
  challengeRaw,
  challengeSource,
}: {
  open: boolean;
  onClose: () => void;
  sellerName: string;
  probedAt?: string;
  challenge: ProbeChallenge | undefined;
  challengeRaw?: string | null;
  challengeSource?: ChallengeSource;
}) {
  const source = challengeSource ?? "body";

  const raw = (() => {
    if (!challengeRaw) return null;
    try {
      return JSON.stringify(JSON.parse(challengeRaw), null, 2);
    } catch {
      // Not JSON — show it verbatim rather than prettifying it into something else.
      return challengeRaw;
    }
  })();

  const code =
    raw ??
    (challenge
      ? JSON.stringify(challenge, null, 2)
      : JSON.stringify({ error: "No valid 402 challenge captured in latest probe." }, null, 2));

  const label = raw
    ? `402 challenge as returned · ${source}`
    : "Waypoint's normalised terms — raw payload not captured";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`HTTP 402 challenge — ${sellerName}`}
      description={
        probedAt
          ? `Captured from the seller at ${probedAt}, carried in the ${source}.`
          : `Read from the ${source} of the seller's 402 response.`
      }
    >
      <CodeBlock code={code} language="json" label={label} />
    </Dialog>
  );
}
