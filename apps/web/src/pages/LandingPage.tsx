import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  FileSearch,
  Layers,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { CodeBlock } from "../components/CodeBlock";
import { EmptyState } from "../components/EmptyState";
import { ErrorPanel } from "../components/ErrorPanel";
import { ExternalLink } from "../components/ExternalLink";
import { WaypointMark } from "../components/Navbar";
import { PriceTag } from "../components/PriceTag";
import { SectionHeading } from "../components/SectionHeading";
import { SellerCard, SellerCardSkeleton } from "../components/SellerCard";
import { SettlementsTable } from "../components/SettlementsTable";
import { ConfidenceBadge, StatusBadge } from "../components/StatusBadge";
import { TxLink } from "../components/TxLink";
import { getStats, listSellers, listSettlements } from "../lib/api";
import {
  formatAmount,
  formatCount,
  formatRelativeTime,
  stellarExpertTxUrl,
  truncateHash,
} from "../lib/format";
import { Link } from "../lib/router";
import type { NetworkStats, Seller, Settlement } from "../lib/types";

const FALSE_POSITIVE_HASH =
  "f99a5c122a59608e9221b5f066549e3c1e37bc07f707f684efbec74f0eec1303";

const MCP_SNIPPET = `{
  "mcpServers": {
    "waypoint": {
      "command": "node",
      "args": ["apps/mcp/dist/index.js"],
      "env": { "WAYPOINT_API_URL": "http://localhost:8787" }
    }
  }
}`;

const PROBLEM_CARDS = [
  {
    index: "01",
    title: "No directory.",
    body: "An agent with a funded wallet has nowhere to look. There is no list of APIs that accept x402 on Stellar.",
  },
  {
    index: "02",
    title: "No price signal.",
    body: "Two sellers can charge wildly different amounts for the same data, and nothing compares them.",
  },
  {
    index: "03",
    title: "No proof.",
    body: "A seller cannot show a customer, an investor, or an auditor that anyone is actually paying them.",
  },
];

const LIMITATIONS = [
  {
    index: "01",
    text: "Attribution depends on a facilitator publishing its signers. A seller using an unlisted facilitator will not be counted.",
  },
  {
    index: "02",
    text: "The registry only contains endpoints Waypoint could reach and probe. It is not exhaustive and does not claim to be.",
  },
  {
    index: "03",
    text: "Testnet volumes are small. The numbers are real, and they are early.",
  },
  {
    index: "04",
    text: "x402 only. MPP sessions are not indexed yet.",
  },
  {
    index: "05",
    text: "Horizon does not expose the Soroban authorization tree, so we verify what was invoked — not who signed it. That check is not implemented, and this page does not claim it is.",
  },
];

export function LandingPage({
  onMockDetected,
}: {
  onMockDetected: (isMock: boolean) => void;
}) {
  const [stats, setStats] = useState<NetworkStats | null>(null);
  const [statsError, setStatsError] = useState(false);

  const [sellers, setSellers] = useState<Seller[]>([]);
  const [sellersLoading, setSellersLoading] = useState(true);
  const [sellersError, setSellersError] = useState(false);

  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [settlementsLoading, setSettlementsLoading] = useState(true);
  const [settlementsError, setSettlementsError] = useState(false);

  const loadData = useCallback(() => {
    setStatsError(false);
    setSellersLoading(true);
    setSellersError(false);
    setSettlementsLoading(true);
    setSettlementsError(false);

    getStats({ network: "stellar:testnet", window: "30d" })
      .then((res) => {
        setStats(res);
        if (res._mock) onMockDetected(true);
      })
      .catch(() => {
        setStats(null);
        setStatsError(true);
      });

    listSellers({ network: "stellar:testnet", sort: "volume" })
      .then((res) => {
        setSellers(res.items);
        if (res.items.some((s) => s._mock)) onMockDetected(true);
      })
      .catch(() => {
        setSellers([]);
        setSellersError(true);
      })
      .finally(() => setSellersLoading(false));

    listSettlements({ network: "stellar:testnet" })
      .then((res) => {
        setSettlements(res.items);
        if (res.items.some((s) => s._mock)) onMockDetected(true);
      })
      .catch(() => {
        setSettlements([]);
        setSettlementsError(true);
      })
      .finally(() => setSettlementsLoading(false));
  }, [onMockDetected]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sellerNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of sellers) map[s.id] = s.name;
    return map;
  }, [sellers]);

  const verifiedCount = useMemo(
    () => sellers.filter((s) => s.status === "verified").length,
    [sellers]
  );

  const previewSellers = useMemo(() => sellers.slice(0, 6), [sellers]);
  const showcaseSellers = useMemo(() => sellers.slice(0, 3), [sellers]);
  const tickerSettlements = useMemo(() => settlements.slice(0, 6), [settlements]);
  const showcaseSettlements = useMemo(() => settlements.slice(0, 4), [settlements]);
  const leadSeller = sellers[0] ?? null;
  const leadSettlement = settlements[0] ?? null;

  const statOrDash = (value: number | undefined | null) => {
    if (statsError || value === undefined || value === null || value === 0) {
      return { value: "—", footnote: "not yet indexed" };
    }
    return { value: formatCount(value), footnote: "Stellar testnet · 30d" };
  };

  const sellersStat = statOrDash(
    verifiedCount > 0 ? verifiedCount : stats?.uniqueSellers
  );
  const settlementsStat = statOrDash(stats?.settlements);
  const rejectedStat = statOrDash(stats?.rejected);

  return (
    <div className="w-full min-w-0">
      {/* Hero section on Avero architectural grid */}
      <section className="relative overflow-hidden pt-12 pb-12 sm:pt-16 sm:pb-16">
        <div
          aria-hidden="true"
          className="avero-grid-bg pointer-events-none absolute inset-0"
        />

        <div className="relative mx-auto max-w-[1120px] px-5 sm:px-8">
          <div className="mx-auto max-w-[760px] text-center">
            <div className="font-mono text-xs font-medium tracking-wide text-[var(--accent)]">
              Stellar x402 · On-chain settlement ledger
            </div>

            <h1 className="avero-heading-grad mx-auto mt-4 max-w-[15ch] text-[42px] font-semibold leading-[1.03] tracking-[-0.035em] text-balance sm:text-[60px] lg:text-[72px]">
              Agents can pay. They can&apos;t shop.
            </h1>

            <p className="mx-auto mt-5 max-w-[54ch] text-[15.5px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
              Waypoint is the probe-verified registry of x402 sellers on Stellar
              — and the ledger that proves they&apos;re getting paid.
              Attribution is read from the chain. Sellers integrate nothing.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/registry"
                className="avero-btn-primary inline-flex h-11 items-center justify-center rounded-[14px] px-6 text-[14px] font-semibold whitespace-nowrap"
              >
                Browse the registry →
              </Link>
              <a
                href="#attribution"
                className="avero-btn-secondary inline-flex h-11 items-center justify-center rounded-[14px] px-5 text-[14px] font-medium whitespace-nowrap"
              >
                See the attribution rule
              </a>
            </div>
          </div>

          {/* Iconic Avero Elevated Dashboard Frame populated with live Waypoint telemetry */}
          <div className="avero-dash-frame mt-12 rounded-[24px] p-2 sm:mt-14 sm:p-3">
            <div className="grid grid-cols-1 overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] lg:grid-cols-[216px_minmax(0,1fr)]">
              {/* Compact Showcase Rail */}
              <aside className="hidden flex-col justify-between border-r border-[var(--border)] bg-[var(--plan-surface)] p-4 lg:flex">
                <div className="space-y-5">
                  <div className="avero-dash-card flex items-center justify-between rounded-[12px] px-3 py-2.5">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text)]">
                      <WaypointMark className="h-4 w-4 text-[var(--accent)]" />
                      <span>Waypoint</span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      testnet
                    </span>
                  </div>

                  <div className="space-y-1 text-[13px] font-medium">
                    <div className="rounded-[10px] bg-[var(--surface)] px-3 py-2 text-[var(--text)] shadow-2xs">
                      Telemetry overview
                    </div>
                    <Link
                      href="/registry"
                      className="block rounded-[10px] px-3 py-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      Seller registry
                    </Link>
                    <Link
                      href="/settlements"
                      className="block rounded-[10px] px-3 py-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      Settlement ledger
                    </Link>
                    <Link
                      href="/settlements?tab=rejected"
                      className="block rounded-[10px] px-3 py-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      Rejected candidates
                    </Link>
                    <Link
                      href="/docs"
                      className="block rounded-[10px] px-3 py-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      MCP &amp; JSON API
                    </Link>
                  </div>
                </div>

                <div className="avero-dash-card rounded-[14px] p-3.5">
                  <div className="text-xs font-semibold text-[var(--text)]">
                    Probe-verified index
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                    No self-reported stats. Every seller answered a live HTTP 402
                    challenge.
                  </p>
                  <Link
                    href="/docs#listing"
                    className="mt-3 inline-flex items-center text-[11.5px] font-medium text-[var(--accent)] hover:underline"
                  >
                    Read probe spec →
                  </Link>
                </div>
              </aside>

              {/* Main Dashboard Canvas */}
              <div className="min-w-0 space-y-5 p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                  <div>
                    <div className="text-[12px] font-medium text-[var(--text-muted)]">
                      Live network snapshot
                    </div>
                    <div className="mt-0.5 text-[18px] font-semibold tracking-tight text-[var(--text)]">
                      Stellar testnet · x402 attribution
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {stats?.asOf ? `as of ${formatRelativeTime(stats.asOf)}` : "as of —"}
                    </span>
                    <Link
                      href="/settlements"
                      className="avero-btn-secondary inline-flex h-8 items-center rounded-[10px] px-3 text-xs font-medium whitespace-nowrap"
                    >
                      View ledger →
                    </Link>
                  </div>
                </div>

                {/* 3 KPI Stat Cards matching Avero dashboard metrics */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="avero-dash-card flex items-center justify-between gap-3 rounded-[16px] p-4">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium text-[var(--text-muted)]">
                        Sellers verified
                      </div>
                      <div className="mt-1 font-mono text-[24px] font-semibold tracking-tight text-[var(--text)] tabular-nums">
                        {sellersStat.value}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {sellersStat.footnote}
                      </div>
                    </div>
                    <span className="avero-tag-chip inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[var(--accent)]">
                      <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                  </div>

                  <div className="avero-dash-card flex items-center justify-between gap-3 rounded-[16px] p-4">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium text-[var(--text-muted)]">
                        Settlements indexed
                      </div>
                      <div className="mt-1 font-mono text-[24px] font-semibold tracking-tight text-[var(--text)] tabular-nums">
                        {settlementsStat.value}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {settlementsStat.footnote}
                      </div>
                    </div>
                    <span className="avero-tag-chip inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[var(--success)]">
                      <Activity className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                  </div>

                  <div className="avero-dash-card flex items-center justify-between gap-3 rounded-[16px] p-4">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium text-[var(--text-muted)]">
                        Rejected candidates
                      </div>
                      <div className="mt-1 font-mono text-[24px] font-semibold tracking-tight text-[var(--text)] tabular-nums">
                        {rejectedStat.value}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {rejectedStat.footnote}
                      </div>
                    </div>
                    <span className="avero-tag-chip inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[var(--warning)]">
                      <ShieldAlert className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                  </div>
                </div>

                {/* 2-Column Live Probe Specimen + Recent Attributed Settlements */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Left: Live 402 Probe Specimen */}
                  <div className="avero-dash-card flex min-w-0 flex-col justify-between rounded-[16px] p-4 sm:p-5 lg:col-span-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text)]">
                          Live 402 probe specimen
                        </span>
                        {leadSeller ? (
                          <StatusBadge status={leadSeller.status} />
                        ) : (
                          <span className="font-mono text-xs text-[var(--text-muted)]">
                            —
                          </span>
                        )}
                      </div>

                      {leadSeller ? (
                        <div className="mt-4 space-y-3.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <PriceTag price={leadSeller.price} size="lg" />
                            <span className="font-mono text-xs font-medium text-[var(--success)] tabular-nums">
                              {leadSeller.latestProbe &&
                              leadSeller.latestProbe.httpStatus > 0
                                ? `HTTP ${leadSeller.latestProbe.httpStatus} · ${formatCount(leadSeller.latestProbe.latencyMs)} ms`
                                : "—"}
                            </span>
                          </div>

                          <div
                            className="truncate rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-secondary)]"
                            title={leadSeller.endpoint}
                          >
                            GET {leadSeller.endpoint}
                          </div>

                          {leadSettlement && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs">
                              <TxLink
                                txHash={leadSettlement.txHash}
                                network={leadSettlement.network}
                              />
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-medium text-[var(--text)] tabular-nums">
                                  {formatAmount(
                                    leadSettlement.amount,
                                    leadSettlement.asset.code
                                  )}
                                </span>
                                <ConfidenceBadge
                                  confidence={leadSettlement.confidence}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="py-6 font-mono text-xs text-[var(--text-muted)]">
                          No probe specimen indexed yet.
                        </div>
                      )}
                    </div>

                    {leadSeller && (
                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                        <span className="font-mono text-[var(--text-muted)] tabular-nums">
                          {leadSeller.latestProbe
                            ? `probed ${formatRelativeTime(leadSeller.latestProbe.probedAt)}`
                            : "—"}
                        </span>
                        <Link
                          href={`/registry/${leadSeller.id}`}
                          className="font-medium text-[var(--accent)] hover:underline"
                        >
                          Inspect probe →
                        </Link>
                      </div>
                    )}
                  </div>

                  {/* Right: Recent Attributed Settlements List */}
                  <div className="avero-dash-card flex min-w-0 flex-col justify-between rounded-[16px] p-4 sm:p-5 lg:col-span-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text)]">
                          Recent attributed settlements
                        </span>
                        <Link
                          href="/settlements"
                          className="font-mono text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          View all →
                        </Link>
                      </div>

                      {showcaseSettlements.length > 0 ? (
                        <div className="mt-3 divide-y divide-[var(--border)]">
                          {showcaseSettlements.map((row) => (
                            <div
                              key={row.txHash}
                              className="flex items-center justify-between gap-3 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                {row.sellerId ? (
                                  <Link
                                    href={`/registry/${row.sellerId}`}
                                    className="block truncate font-medium text-[var(--text)] hover:text-[var(--accent)]"
                                  >
                                    {sellerNames[row.sellerId] ?? row.sellerId}
                                  </Link>
                                ) : (
                                  <span className="block truncate text-[var(--text-muted)]">
                                    unattributed
                                  </span>
                                )}
                                <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                                  {truncateHash(row.txHash)} ·{" "}
                                  {formatRelativeTime(row.closedAt)}
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="font-mono font-medium text-[var(--text)] tabular-nums">
                                  {formatAmount(row.amount, row.asset.code)}
                                </span>
                                <ConfidenceBadge confidence={row.confidence} />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-8 text-center font-mono text-xs text-[var(--text-muted)]">
                          {settlementsLoading
                            ? "Loading recent settlements..."
                            : "No settlements attributed yet."}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Top Sellers Strip inside Showcase */}
                {showcaseSellers.length > 0 && (
                  <div className="rounded-[16px] border border-[var(--border)] bg-[var(--plan-surface)] p-3.5 sm:p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Top verified endpoints
                      </span>
                      <Link
                        href="/registry"
                        className="font-mono text-xs text-[var(--accent)] hover:underline"
                      >
                        Browse all {sellers.length} →
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {showcaseSellers.map((seller) => (
                        <Link
                          key={seller.id}
                          href={`/registry/${seller.id}`}
                          className="avero-dash-card group flex min-w-0 flex-col justify-between rounded-[14px] p-3.5 transition-colors duration-150 hover:border-[var(--accent-border)]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="truncate text-[13px] font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                              {seller.name}
                            </span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent)]"
                              strokeWidth={1.75}
                            />
                          </div>
                          <div className="mt-2.5 flex items-baseline justify-between gap-2">
                            <PriceTag price={seller.price} size="sm" />
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">
                              {seller.category}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The problem — 3 elevated Avero cards */}
      <section
        id="problem"
        className="mx-auto max-w-[1120px] px-5 pt-20 sm:px-8 sm:pt-24"
      >
        <div className="mx-auto max-w-[640px] text-center">
          <div className="font-mono text-xs font-medium text-[var(--accent)]">
            The problem
          </div>
          <h2 className="avero-heading-grad mt-2 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[42px]">
            Everyone built the plumbing. Nobody built the market.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {PROBLEM_CARDS.map((card) => (
            <div
              key={card.index}
              className="avero-card flex flex-col justify-between rounded-[22px] p-6 sm:p-7"
            >
              <div>
                <span className="avero-tag-chip inline-flex h-10 w-10 items-center justify-center rounded-[12px] font-mono text-xs font-semibold text-[var(--accent)]">
                  {card.index}
                </span>
                <h3 className="mt-5 text-[20px] font-semibold tracking-tight text-[var(--text)]">
                  {card.title}
                </h3>
                <p className="mt-2.5 text-[14.5px] leading-[1.6] text-[var(--text-secondary)]">
                  {card.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How attribution works — Avero 2-column comparison layout */}
      <section
        id="attribution"
        className="mx-auto max-w-[1120px] px-5 pt-20 sm:px-8 sm:pt-24"
      >
        <div className="mx-auto max-w-[660px] text-center">
          <div className="font-mono text-xs font-medium text-[var(--accent)]">
            01 · On-chain attribution
          </div>
          <h2 className="avero-heading-grad mt-2 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[42px]">
            How attribution works
          </h2>
          <p className="mt-3 text-[15.5px] text-[var(--text-secondary)]">
            Every indexed payment passes a deterministic ledger predicate — and
            every non-payment fee-bump is recorded for auditability.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          {/* Left card: Attribution Predicate */}
          <div className="avero-card flex min-w-0 flex-col justify-between rounded-[24px] p-6 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs font-medium text-[var(--accent)]">
                  Attribution predicate
                </span>
                <span className="avero-tag-chip inline-flex h-9 w-9 items-center justify-center rounded-[12px] text-[var(--accent)]">
                  <Layers className="h-4 w-4" strokeWidth={1.75} />
                </span>
              </div>

              <h3 className="mt-3 text-[22px] font-semibold tracking-tight text-[var(--text)]">
                Deterministic on-chain filter
              </h3>

              <div className="mt-5 overflow-x-auto rounded-[16px] border border-[var(--console-border)] bg-[var(--console-bg)] p-5 font-mono text-[12px] leading-[1.85] text-[var(--console-text)]">
                <pre className="whitespace-pre">
{`1 · submitter = a published facilitator signer
      fee_account      (fee-bump mode)
      source_account   (single-signer fallback)

2 · transaction succeeded

3 · inner op = invoke_host_function → transfer
      target = an allowlisted SEP-41 token
      args   = (from: Address, to: Address, amount: i128)`}
                </pre>
              </div>

              <ul className="mt-6 space-y-3 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                    strokeWidth={1.75}
                  />
                  <span>
                    Signer membership anchors the transaction to a known x402
                    facilitator rather than an arbitrary fee-bump.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                    strokeWidth={1.75}
                  />
                  <span>
                    The operation must call{" "}
                    <code className="font-mono text-xs text-[var(--text)]">
                      transfer
                    </code>{" "}
                    on an allowlisted SEP-41 token. In a sample of 24 testnet
                    transactions, 16 invoked other functions on other contracts
                    that merely moved USDC as a side effect — those are excluded.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                    strokeWidth={1.75}
                  />
                  <span>
                    Arguments must decode as{" "}
                    <code className="font-mono text-xs text-[var(--text)]">
                      (Address, Address, i128)
                    </code>
                    . If they do not, the transaction is rejected rather than
                    recorded with a guessed amount.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right card: False Positive Audit Card */}
          <div className="avero-plan-card flex min-w-0 flex-col justify-between rounded-[24px] p-6 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs font-medium text-[var(--warning)]">
                  Auditability · False-positive proof
                </span>
                <span className="avero-tag-chip inline-flex h-9 w-9 items-center justify-center rounded-[12px] text-[var(--warning)]">
                  <FileSearch className="h-4 w-4" strokeWidth={1.75} />
                </span>
              </div>

              <h3 className="mt-3 text-[22px] font-semibold tracking-tight text-[var(--text)]">
                The obvious filter is wrong.
              </h3>

              <p className="mt-3 text-[14.5px] leading-[1.65] text-[var(--text-secondary)]">
                Filtering on the fee account alone over-counts. This
                transaction is fee-bumped by a live facilitator and is{" "}
                <em>not</em> a payment — the inner operation is{" "}
                <code className="rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
                  invoke_host_function → InvokeContract
                </code>
                , with a parameter named{" "}
                <code className="rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
                  current_seed
                </code>
                .
              </p>

              <div className="avero-card mt-5 rounded-[16px] p-4 font-mono text-xs">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Rejected candidate transaction
                </div>
                <div className="mt-1.5 break-all text-[var(--text)]">
                  {FALSE_POSITIVE_HASH}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-[var(--text-secondary)]">
                  <span>stellar:testnet</span>
                  <ExternalLink
                    href={stellarExpertTxUrl("stellar:testnet", FALSE_POSITIVE_HASH)}
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    {truncateHash(FALSE_POSITIVE_HASH)} on Stellar Expert
                  </ExternalLink>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
              <p className="text-[14px] font-semibold text-[var(--text)]">
                Waypoint rejects it — and shows you that it did.
              </p>
              <Link
                href="/settlements?tab=rejected"
                className="avero-btn-secondary inline-flex h-9 items-center rounded-[12px] px-3.5 text-xs font-medium whitespace-nowrap"
              >
                Inspect rejected →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Registry preview */}
      <section className="mx-auto max-w-[1120px] px-5 pt-20 sm:px-8 sm:pt-24">
        <SectionHeading
          index="02 · Registry"
          title="Verified sellers"
          subtitle="Live endpoints that answered a real HTTP 402 challenge."
          action={{ label: "View all →", href: "/registry" }}
          className="mb-7"
        />

        {sellersError ? (
          <ErrorPanel onRetry={loadData} />
        ) : sellersLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SellerCardSkeleton key={idx} />
            ))}
          </div>
        ) : previewSellers.length === 0 ? (
          <EmptyState
            heading="No sellers indexed yet."
            body="Waypoint lists a seller only after probing it and receiving a valid 402 challenge. Nothing has passed that check on this network."
            action={{
              label: "Read how verification works →",
              href: "/docs#listing",
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {previewSellers.map((seller) => (
              <SellerCard key={seller.id} seller={seller} />
            ))}
          </div>
        )}
      </section>

      {/* Settlement ticker */}
      <section className="mx-auto max-w-[1120px] px-5 pt-20 sm:px-8 sm:pt-24">
        <SectionHeading
          index="03 · Ledger"
          title="Latest settlements"
          subtitle="Click any row or confidence indicator to inspect raw attribution evidence."
          action={{ label: "View ledger →", href: "/settlements" }}
          className="mb-7"
        />

        {settlementsError ? (
          <ErrorPanel onRetry={loadData} />
        ) : (
          <SettlementsTable
            settlements={tickerSettlements}
            loading={settlementsLoading}
            sellerNames={sellerNames}
          />
        )}
      </section>

      {/* Two-column value props: For sellers / For agents */}
      <section className="mx-auto max-w-[1120px] px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="avero-card flex min-w-0 flex-col justify-between rounded-[24px] p-6 sm:p-8">
            <div>
              <div className="font-mono text-xs font-medium text-[var(--accent)]">
                For sellers
              </div>
              <h2 className="avero-heading-grad mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[32px]">
                Get verified, not listed.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.65] text-[var(--text-secondary)]">
                Waypoint probes your endpoint on a schedule. If it answers{" "}
                <code className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
                  402
                </code>{" "}
                with a valid challenge, you&apos;re in. If it stops, you decay
                to{" "}
                <code className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-xs text-[var(--text)]">
                  stale
                </code>
                . You never submit a form and you never report your own numbers.
              </p>
            </div>

            <div className="mt-6 rounded-[16px] border border-[var(--border)] bg-[var(--plan-surface)] p-4 sm:p-5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Probe verification lifecycle
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="avero-dash-card rounded-[12px] p-3">
                  <div className="text-[var(--success)]">verified</div>
                  <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                    valid 402 exact
                  </div>
                </div>
                <div className="avero-dash-card rounded-[12px] p-3">
                  <div className="text-[var(--warning)]">stale</div>
                  <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                    missed recent probe
                  </div>
                </div>
                <div className="avero-dash-card rounded-[12px] p-3">
                  <div className="text-[var(--text-muted)]">unreachable</div>
                  <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                    history preserved
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <Link
                  href="/docs#listing"
                  className="text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  Read probe verification rules →
                </Link>
              </div>
            </div>
          </div>

          <div className="avero-card flex min-w-0 flex-col justify-between rounded-[24px] p-6 sm:p-8">
            <div>
              <div className="font-mono text-xs font-medium text-[var(--accent)]">
                For agents
              </div>
              <h2 className="avero-heading-grad mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[32px]">
                One call to find, one call to pay.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.65] text-[var(--text-secondary)]">
                Point your agent at the MCP server or the JSON API. Search by
                category, price ceiling and asset, then pay the seller directly
                over x402.
              </p>
            </div>
            <div className="mt-6">
              <CodeBlock
                code={MCP_SNIPPET}
                language="json"
                label="MCP configuration"
              />
            </div>
          </div>
        </div>
      </section>

      {/* What this doesn't do — Avero FAQ-style centered cards */}
      <section className="mx-auto max-w-[840px] px-5 pt-20 sm:px-8 sm:pt-24">
        <div className="text-center">
          <div className="font-mono text-xs font-medium text-[var(--accent)]">
            04 · Scope &amp; boundaries
          </div>
          <h2 className="avero-heading-grad mt-2 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[38px]">
            What this doesn&apos;t do
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {LIMITATIONS.map((item) => (
            <div
              key={item.index}
              className="avero-card flex items-start gap-4 rounded-[18px] p-5 sm:px-6"
            >
              <span className="avero-tag-chip inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] font-mono text-xs font-semibold text-[var(--accent)]">
                {item.index}
              </span>
              <p className="pt-0.5 text-[14.5px] leading-[1.6] text-[var(--text-secondary)]">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Closing CTA band on architectural grid */}
      <section className="relative mx-auto mt-16 max-w-[1120px] overflow-hidden px-5 py-16 text-center sm:px-8 sm:py-20">
        <div
          aria-hidden="true"
          className="avero-grid-bg pointer-events-none absolute inset-0"
        />
        <div className="relative mx-auto max-w-[600px]">
          <h2 className="avero-heading-grad text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[46px]">
            Explore verified sellers on Stellar.
          </h2>
          <p className="mx-auto mt-3 max-w-[46ch] text-[15.5px] text-[var(--text-secondary)]">
            Inspect live x402 challenges, verify per-call pricing, and audit
            on-chain settlement attribution.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/registry"
              className="avero-btn-primary inline-flex h-11 items-center justify-center rounded-[14px] px-6 text-[14px] font-semibold whitespace-nowrap"
            >
              Browse the registry →
            </Link>
            <Link
              href="/settlements"
              className="avero-btn-secondary inline-flex h-11 items-center justify-center rounded-[14px] px-5 text-[14px] font-medium whitespace-nowrap"
            >
              View ledger
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
