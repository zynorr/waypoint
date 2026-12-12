import React from "react";
import { stellarExpertTxUrl, truncateHash } from "../lib/format";
import type { Network } from "../lib/types";
import { CopyableAddress } from "./CopyableAddress";
import { ExternalLink } from "./ExternalLink";

export function TxLink({
  txHash,
  network,
  showCopy = true,
}: {
  txHash: string | null | undefined;
  network: Network;
  showCopy?: boolean;
}) {
  if (!txHash) {
    return <span className="font-mono text-[13px] text-[var(--text-muted)]">—</span>;
  }

  const href = stellarExpertTxUrl(network, txHash);
  const short = truncateHash(txHash);

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[13px]">
      {showCopy ? (
        <CopyableAddress value={txHash} kind="hash" />
      ) : (
        <span title={txHash}>{short}</span>
      )}
      <ExternalLink
        href={href}
        onClick={(e) => e.stopPropagation()}
        ariaLabel={`View transaction ${short} on Stellar Expert`}
        title={`Open ${txHash} on Stellar Expert`}
        className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)]"
      >
        <span className="sr-only">Stellar Expert</span>
      </ExternalLink>
    </span>
  );
}
