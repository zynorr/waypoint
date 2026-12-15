import React, { useMemo, useState } from "react";
import { getOurPayer } from "../lib/api";
import { formatRelativeTime } from "../lib/format";
import { Link } from "../lib/router";
import type { Settlement } from "../lib/types";
import { CopyableAddress } from "./CopyableAddress";
import { DataTable, type Column } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { SettlementSheet } from "./SettlementSheet";
import { ConfidenceBadge } from "./StatusBadge";
import { TxLink } from "./TxLink";

export function SettlementsTable({
  settlements,
  loading = false,
  skeletonRows = 6,
  sellerNames = {},
  hideSellerColumn = false,
  emptyHeading = "No settlements attributed yet.",
  emptyBody = "Attribution requires a facilitator that publishes its signers. Nothing has been matched on this network.",
}: {
  settlements: Settlement[];
  loading?: boolean;
  skeletonRows?: number;
  sellerNames?: Record<string, string>;
  hideSellerColumn?: boolean;
  emptyHeading?: string;
  emptyBody?: string;
}) {
  const [selected, setSelected] = useState<Settlement | null>(null);
  const ourPayer = useMemo(() => getOurPayer(), []);

  const columns = useMemo<Array<Column<Settlement>>>(() => {
    const base: Array<Column<Settlement>> = [
      {
        key: "time",
        header: "Time",
        render: (row) => (
          <span
            title={row.closedAt}
            className="font-mono text-xs text-[var(--text-secondary)] tabular-nums"
          >
            {formatRelativeTime(row.closedAt)}
          </span>
        ),
      },
    ];

    if (!hideSellerColumn) {
      base.push({
        key: "seller",
        header: "Seller",
        render: (row) =>
          row.sellerId ? (
            <Link
              href={`/registry/${row.sellerId}`}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
            >
              {sellerNames[row.sellerId] ?? row.sellerId}
            </Link>
          ) : (
            <span className="text-[var(--text-muted)]">unattributed</span>
          ),
      });
    }

    base.push(
      {
        key: "amount",
        header: "Amount",
        align: "right",
        render: (row) => (
          <span className="font-mono text-[13px] text-[var(--text)] tabular-nums">
            {row.amount}
          </span>
        ),
      },
      {
        key: "asset",
        header: "Asset",
        render: (row) => (
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {row.asset.code}
          </span>
        ),
      },
      {
        key: "from",
        header: "From",
        render: (row) => (
          <span className="inline-flex items-center gap-2">
            <CopyableAddress value={row.from} kind="account" />
            {ourPayer !== "" && row.from === ourPayer && (
              <span
                title="Paid by this repository's own buyer loop (apps/buyer)"
                className="shrink-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-tint)] px-2 py-0.5 text-[10.5px] font-semibold tracking-wide text-[var(--accent)]"
              >
                OURS
              </span>
            )}
          </span>
        ),
      },
      {
        key: "to",
        header: "To",
        render: (row) => <CopyableAddress value={row.to} kind="account" />,
      },
      {
        key: "facilitator",
        header: "Facilitator",
        render: (row) => (
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {row.facilitator.name}
          </span>
        ),
      },
      {
        key: "tx",
        header: "Tx",
        render: (row) => <TxLink txHash={row.txHash} network={row.network} />,
      },
      {
        key: "confidence",
        header: "Confidence",
        render: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelected(row);
            }}
            aria-label={`Inspect settlement ${row.txHash.slice(0, 8)} evidence`}
            className="inline-flex items-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          >
            <ConfidenceBadge confidence={row.confidence} />
          </button>
        ),
      }
    );

    return base;
  }, [hideSellerColumn, sellerNames, ourPayer]);

  return (
    <>
      <DataTable
        ariaLabel="Attributed x402 settlements"
        columns={columns}
        rows={settlements}
        rowKey={(r) => r.txHash}
        loading={loading}
        skeletonRows={skeletonRows}
        onRowClick={(row) => setSelected(row)}
        emptySlot={<EmptyState heading={emptyHeading} body={emptyBody} />}
      />
      <SettlementSheet settlement={selected} onClose={() => setSelected(null)} />
    </>
  );
}
