import React from "react";
import type { ProbeChallenge } from "../lib/types";
import { CodeBlock } from "./CodeBlock";
import { Dialog } from "./ui/Dialog";

export function ChallengeDialog({
  open,
  onClose,
  sellerName,
  probedAt,
  challenge,
}: {
  open: boolean;
  onClose: () => void;
  sellerName: string;
  probedAt?: string;
  challenge: ProbeChallenge | undefined;
}) {
  const formattedJson = challenge
    ? JSON.stringify(challenge, null, 2)
    : JSON.stringify({ error: "No valid 402 challenge captured in latest probe." }, null, 2);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`HTTP 402 challenge — ${sellerName}`}
      description={
        probedAt
          ? `Captured directly from the seller endpoint at ${probedAt}`
          : "Raw 402 Payment Required payload returned to Waypoint's probe worker"
      }
    >
      <CodeBlock
        code={formattedJson}
        language="json"
        label="402 Payment Required body"
      />
    </Dialog>
  );
}
