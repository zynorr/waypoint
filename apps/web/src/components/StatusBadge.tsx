import React from "react";
import type { Confidence, RejectionReason, SellerStatus } from "../lib/types";

const STATUS_CONFIG: Record<
  SellerStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  verified: {
    label: "verified",
    badgeClass:
      "border-[var(--border)] bg-[var(--success-bg)] text-[var(--success)]",
    dotClass: "bg-[var(--success)]",
  },
  stale: {
    label: "stale",
    badgeClass:
      "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]",
    dotClass: "bg-[var(--warning)]",
  },
  unreachable: {
    label: "unreachable",
    badgeClass:
      "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]",
    dotClass: "bg-[var(--text-muted)]",
  },
  pending: {
    label: "pending",
    badgeClass:
      "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]",
    dotClass: "border border-[var(--text-secondary)] bg-transparent",
  },
};

export function StatusBadge({ status }: { status: SellerStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11.5px] font-medium whitespace-nowrap ${cfg.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const isConfirmed = confidence === "confirmed";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11.5px] font-medium whitespace-nowrap ${
        isConfirmed
          ? "border-[var(--border)] bg-[var(--success-bg)] text-[var(--success)]"
          : "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isConfirmed ? "bg-[var(--success)]" : "bg-[var(--warning)]"
        }`}
        aria-hidden="true"
      />
      <span>{confidence}</span>
    </span>
  );
}

// Mirrors RejectReason in @waypoint/core. Readable label for scanning; the
// exact identifier stays available via the title attribute and the detail text.
const REASON_LABELS: Record<RejectionReason, string> = {
  signer_not_known: "unknown signer",
  failed_transaction: "failed transaction",
  no_invoke_contract: "no contract invocation",
  inner_op_not_transfer: "not a transfer",
  not_sep41_contract: "not a SEP-41 token",
  no_auth_entry: "no auth entry",
};

export function ReasonBadge({ reason }: { reason: RejectionReason }) {
  return (
    <span
      title={reason}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2.5 py-0.5 font-mono text-[11.5px] font-medium text-[var(--warning)] whitespace-nowrap"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--warning)]" aria-hidden="true" />
      <span>{REASON_LABELS[reason]}</span>
    </span>
  );
}
