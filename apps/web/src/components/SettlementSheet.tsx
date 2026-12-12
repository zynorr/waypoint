import React from "react";
import {
  formatAmount,
  formatCount,
  formatRelativeTime,
  networkLabel,
  stellarExpertContractUrl,
  stellarExpertTxUrl,
} from "../lib/format";
import { Link } from "../lib/router";
import type { Settlement } from "../lib/types";
import { CopyableAddress } from "./CopyableAddress";
import { ExternalLink } from "./ExternalLink";
import { ConfidenceBadge } from "./StatusBadge";
import { Sheet } from "./ui/Sheet";

export function SettlementSheet({
  settlement,
  onClose,
}: {
  settlement: Settlement | null;
  onClose: () => void;
}) {
  if (!settlement) {
    return (
      <Sheet open={false} onClose={onClose} title="Settlement evidence">
        {null}
      </Sheet>
    );
  }

  const evidenceSentence = settlement.evidence.feeBump
    ? "The fee account matched a published facilitator signer, and the inner operation was a transfer on an allowlisted SEP-41 token."
    : "The source account matched a published facilitator signer (single-signer mode), and the inner operation was a transfer on an allowlisted SEP-41 token.";

  return (
    <Sheet
      open={Boolean(settlement)}
      onClose={onClose}
      title="Settlement evidence"
      subtitle={`${networkLabel(settlement.network)} · Ledger ${formatCount(settlement.ledger)}`}
    >
      <div className="space-y-6 text-sm">
        <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-lg font-semibold text-[var(--text)] tabular-nums">
              {formatAmount(settlement.amount, settlement.asset.code)}
            </span>
            <ConfidenceBadge confidence={settlement.confidence} />
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {evidenceSentence}
          </p>
        </div>

        <dl className="divide-y divide-[var(--border)] rounded-[16px] border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-xs text-[var(--text-muted)]">Transaction</dt>
            <dd className="flex items-center gap-2">
              <CopyableAddress value={settlement.txHash} kind="hash" />
              <ExternalLink
                href={stellarExpertTxUrl(settlement.network, settlement.txHash)}
                ariaLabel="View transaction on Stellar Expert"
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)]"
              >
                Explorer
              </ExternalLink>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-xs text-[var(--text-muted)]">Closed</dt>
            <dd
              className="font-mono text-xs text-[var(--text)] tabular-nums"
              title={settlement.closedAt}
            >
              {formatRelativeTime(settlement.closedAt)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-xs text-[var(--text-muted)]">Seller</dt>
            <dd className="text-xs">
              {settlement.sellerId ? (
                <Link
                  href={`/registry/${settlement.sellerId}`}
                  onClick={onClose}
                  className="font-mono text-[var(--accent)] hover:underline"
                >
                  {settlement.sellerId}
                </Link>
              ) : (
                <span className="text-[var(--text-muted)]">unattributed</span>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-xs text-[var(--text-muted)]">From</dt>
            <dd>
              <CopyableAddress value={settlement.from} kind="account" />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-xs text-[var(--text-muted)]">To</dt>
            <dd>
              <CopyableAddress value={settlement.to} kind="account" />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-xs text-[var(--text-muted)]">Facilitator</dt>
            <dd className="font-mono text-xs text-[var(--text)]">
              {settlement.facilitator.name}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-xs text-[var(--text-muted)]">Channel source</dt>
            <dd>
              <CopyableAddress value={settlement.channelSource} kind="account" />
            </dd>
          </div>
        </dl>

        <div>
          <h3 className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
            Attribution evidence
          </h3>
          <dl className="divide-y divide-[var(--border)] rounded-[16px] border border-[var(--border)] bg-[var(--surface-subtle)] font-mono text-xs">
            <div className="flex items-center justify-between px-4 py-2.5">
              <dt className="text-[var(--text-muted)]">feeBump</dt>
              <dd className="text-[var(--text)]">{String(settlement.evidence.feeBump)}</dd>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <dt className="text-[var(--text-muted)]">innerFunction</dt>
              <dd className="text-[var(--text)]">{settlement.evidence.innerFunction}</dd>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <dt className="text-[var(--text-muted)]">signerMatched</dt>
              <dd className="text-[var(--text)]">
                {String(settlement.evidence.signerMatched)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="text-[var(--text-muted)]">contractId</dt>
              <dd className="flex items-center gap-2">
                <CopyableAddress value={settlement.evidence.contractId} kind="contract" />
                <ExternalLink
                  href={stellarExpertContractUrl(
                    settlement.network,
                    settlement.evidence.contractId
                  )}
                  ariaLabel="View contract on Stellar Expert"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)]"
                >
                  Contract
                </ExternalLink>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </Sheet>
  );
}
