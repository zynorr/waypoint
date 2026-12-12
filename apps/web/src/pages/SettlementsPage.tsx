import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CopyableAddress } from "../components/CopyableAddress";
import { DataTable, type Column } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { ErrorPanel } from "../components/ErrorPanel";
import { NetworkSwitcher, useUrlNetwork } from "../components/NetworkSwitcher";
import { SettlementsTable } from "../components/SettlementsTable";
import { StatCell } from "../components/StatCell";
import { ReasonBadge } from "../components/StatusBadge";
import { TxLink } from "../components/TxLink";
import { Tabs } from "../components/ui/Primitives";
import {
  getStats,
  listRejected,
  listSellers,
  listSettlements,
} from "../lib/api";
import { formatCount, formatRelativeTime } from "../lib/format";
import { useRouter } from "../lib/router";
import type {
  NetworkStats,
  RejectedCandidate,
  Seller,
  Settlement,
} from "../lib/types";

type LedgerTab = "settlements" | "rejected";

export function SettlementsPage({
  onMockDetected,
}: {
  onMockDetected: (isMock: boolean) => void;
}) {
  const { search, setSearchParams } = useRouter();
  const [network] = useUrlNetwork();

  const params = new URLSearchParams(search);
  const activeTab: LedgerTab =
    params.get("tab") === "rejected" ? "rejected" : "settlements";
  const assetFilter = params.get("asset") ?? "";
  const sellerFilter = params.get("sellerId") ?? "";

  const [stats, setStats] = useState<NetworkStats | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [rejected, setRejected] = useState<RejectedCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = useCallback(() => {
    setLoading(true);
    setError(null);

    Promise.all([
      getStats({ network, window: "30d" }).catch(() => null),
      listSellers({ network }).catch(() => ({ items: [], cursor: null })),
      listSettlements({
        network,
        asset: assetFilter || undefined,
        sellerId: sellerFilter || undefined,
      }),
      listRejected({ network }),
    ])
      .then(([statsRes, sellersRes, settlementsRes, rejectedRes]) => {
        setStats(statsRes);
        setSellers(sellersRes.items);
        setSettlements(settlementsRes.items);
        setRejected(rejectedRes.items);
        if (
          statsRes?._mock ||
          settlementsRes.items.some((s) => s._mock) ||
          rejectedRes.items.some((r) => r._mock)
        ) {
          onMockDetected(true);
        }
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to load ledger");
      })
      .finally(() => setLoading(false));
  }, [assetFilter, network, onMockDetected, sellerFilter]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const sellerNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of sellers) map[s.id] = s.name;
    return map;
  }, [sellers]);

  const setTab = (tab: LedgerTab) => {
    setSearchParams((prev) => {
      if (tab === "settlements") prev.delete("tab");
      else prev.set("tab", "rejected");
      return prev;
    });
  };

  const setFilter = (key: "asset" | "sellerId", value: string) => {
    setSearchParams((prev) => {
      if (value) prev.set(key, value);
      else prev.delete(key);
      return prev;
    });
  };

  const rejectedColumns = useMemo<Array<Column<RejectedCandidate>>>(
    () => [
      {
        key: "observedAt",
        header: "Observed",
        render: (row) => (
          <span
            title={row.observedAt}
            className="font-mono text-xs text-[var(--text-secondary)] tabular-nums"
          >
            {formatRelativeTime(row.observedAt)}
          </span>
        ),
      },
      {
        key: "reason",
        header: "Reason",
        render: (row) => <ReasonBadge reason={row.reason} />,
      },
      {
        key: "detail",
        header: "Detail",
        wrap: true,
        className: "min-w-[220px] max-w-[340px]",
        render: (row) => (
          <span className="font-mono text-xs text-[var(--text)]">{row.detail}</span>
        ),
      },
      {
        key: "facilitator",
        header: "Facilitator",
        render: (row) => (
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {row.facilitatorName}
          </span>
        ),
      },
      {
        key: "feeAccount",
        header: "Fee account",
        render: (row) => <CopyableAddress value={row.feeAccount} kind="account" />,
      },
      {
        key: "tx",
        header: "Tx",
        render: (row) => <TxLink txHash={row.txHash} network={row.network} />,
      },
    ],
    []
  );

  return (
    <div className="mx-auto max-w-[1120px] space-y-8 px-5 pt-8 sm:px-8 sm:pt-12">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="avero-heading-grad text-[34px] font-semibold tracking-[-0.03em] sm:text-[42px]">
            Settlements
          </h1>
          <p
            className="mt-1.5 font-mono text-xs text-[var(--text-muted)] tabular-nums"
            title={stats?.asOf}
          >
            as of {stats?.asOf ? formatRelativeTime(stats.asOf) : "—"}
          </p>
        </div>
        <NetworkSwitcher size="sm" />
      </div>

      {/* Hairline-joined 4-cell ledger summary */}
      <div className="avero-card grid grid-cols-2 divide-y divide-[var(--border)] overflow-hidden rounded-[20px] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <StatCell
          label="Settlements"
          value={
            stats && stats.settlements > 0 ? formatCount(stats.settlements) : "—"
          }
        />
        <StatCell
          label="Unique payers"
          value={
            stats && stats.uniquePayers > 0 ? formatCount(stats.uniquePayers) : "—"
          }
        />
        <StatCell
          label="Facilitators"
          value={
            stats && stats.facilitators.length > 0
              ? formatCount(stats.facilitators.length)
              : "—"
          }
        />
        <StatCell
          label="Rejected"
          value={stats && stats.rejected > 0 ? formatCount(stats.rejected) : "—"}
        />
      </div>

      {/* Tabs + filters */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <Tabs<LedgerTab>
          ariaLabel="Ledger view"
          value={activeTab}
          onChange={setTab}
          options={[
            { value: "settlements", label: "Settlements", count: settlements.length },
            { value: "rejected", label: "Rejected", count: rejected.length },
          ]}
        />

        {activeTab === "settlements" && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="settlement-asset-filter">
              Filter by asset
            </label>
            <select
              id="settlement-asset-filter"
              value={assetFilter}
              onChange={(e) => setFilter("asset", e.target.value)}
              className="h-10 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] shadow-2xs"
            >
              <option value="">All assets</option>
              <option value="USDC">USDC</option>
              <option value="EURC">EURC</option>
              <option value="XLM">XLM</option>
            </select>

            <label className="sr-only" htmlFor="settlement-seller-filter">
              Filter by seller
            </label>
            <select
              id="settlement-seller-filter"
              value={sellerFilter}
              onChange={(e) => setFilter("sellerId", e.target.value)}
              className="h-10 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] shadow-2xs"
            >
              <option value="">All sellers</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div>
        {error ? (
          <ErrorPanel detail={error} onRetry={loadLedger} />
        ) : activeTab === "settlements" ? (
          <SettlementsTable
            settlements={settlements}
            loading={loading}
            sellerNames={sellerNames}
          />
        ) : (
          <div className="space-y-4">
            <p className="max-w-[70ch] text-[14px] text-[var(--text-secondary)]">
              These transactions matched a facilitator&apos;s fee account but were
              not payments. We record them so our own filter is auditable.
            </p>
            <DataTable
              ariaLabel="Rejected candidate transactions"
              columns={rejectedColumns}
              rows={rejected}
              rowKey={(r) => r.txHash}
              loading={loading}
              emptySlot={
                <EmptyState
                  heading="No rejected candidates recorded."
                  body="No non-payment facilitator transactions have been filtered on this network yet."
                />
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
