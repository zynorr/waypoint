import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, ShieldCheck } from "lucide-react";
import { ChallengeDialog } from "../components/ChallengeDialog";
import { CopyableAddress } from "../components/CopyableAddress";
import { EmptyState } from "../components/EmptyState";
import { ErrorPanel } from "../components/ErrorPanel";
import { ExternalLink } from "../components/ExternalLink";
import { PriceHistoryChart } from "../components/PriceHistoryChart";
import { PriceTag } from "../components/PriceTag";
import { SettlementsTable } from "../components/SettlementsTable";
import { StatusBadge } from "../components/StatusBadge";
import { Skeleton } from "../components/ui/Primitives";
import { useToast } from "../components/ui/Toast";
import { getSeller, listSettlements } from "../lib/api";
import {
  formatCompactVolume,
  formatCount,
  formatRelativeTime,
  formatUptimeRatio,
  networkLabel,
  stellarExpertAccountUrl,
} from "../lib/format";
import { Link } from "../lib/router";
import type { Seller, Settlement } from "../lib/types";

export function SellerDetailPage({
  sellerId,
  onMockDetected,
}: {
  sellerId: string;
  onMockDetected: (isMock: boolean) => void;
}) {
  const { showToast } = useToast();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  const loadDetail = useCallback(() => {
    setLoading(true);
    setError(null);

    Promise.all([
      getSeller(sellerId),
      listSettlements({ sellerId }).catch(() => ({ items: [], cursor: null })),
    ])
      .then(([sellerRes, settlementsRes]) => {
        setSeller(sellerRes);
        setSettlements(settlementsRes.items);
        if (sellerRes._mock) onMockDetected(true);
      })
      .catch((err: unknown) => {
        setSeller(null);
        setError(err instanceof Error ? err.message : "Failed to load seller");
      })
      .finally(() => setLoading(false));
  }, [onMockDetected, sellerId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const copyEndpoint = () => {
    if (!seller) return;
    navigator.clipboard?.writeText(seller.endpoint).catch(() => {});
    setCopiedEndpoint(true);
    showToast("Copied endpoint URL");
    window.setTimeout(() => setCopiedEndpoint(false), 1500);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1120px] px-5 pt-8 sm:px-8 sm:pt-12">
        <Skeleton className="h-4 w-32" />
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Skeleton className="h-9 w-72" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          <div className="lg:col-span-1">
            <Skeleton className="h-80 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !seller) {
    return (
      <div className="mx-auto max-w-[1120px] px-5 pt-8 sm:px-8 sm:pt-12">
        <Link
          href="/registry"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          <span>Back to registry</span>
        </Link>
        <div className="mt-6">
          {error ? (
            <ErrorPanel detail={error} onRetry={loadDetail} />
          ) : (
            <EmptyState
              heading="Seller not found."
              body="No probe-verified seller matches this slug on the active indexer."
              action={{ label: "Browse the registry →", href: "/registry" }}
            />
          )}
        </div>
      </div>
    );
  }

  const probe = seller.latestProbe;

  return (
    <div className="mx-auto max-w-[1180px] px-5 pt-8 sm:px-8 sm:pt-12">
      <Link
        href="/registry"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Registry</span>
      </Link>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_258px]">
        {/* Main column */}
        <div className="min-w-0 space-y-8">
          <div className="border-b border-[var(--border)] pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="avero-heading-grad text-[32px] font-semibold tracking-[-0.03em] sm:text-[38px]">
                {seller.name}
              </h1>
              <StatusBadge status={seller.status} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
              <span>{seller.category}</span>
              <span aria-hidden="true">·</span>
              <span>{networkLabel(seller.network)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {seller.uptime
                  ? `${formatUptimeRatio(seller.uptime.ratio)} uptime (${seller.uptime.window})`
                  : "uptime —"}
              </span>
            </div>
            <p className="mt-4 max-w-[65ch] text-[15px] leading-[1.65] text-[var(--text-secondary)]">
              {seller.description}
            </p>
          </div>

          {seller.status === "stale" && (
            <div className="rounded-[16px] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-[13px] text-[var(--warning)]">
              This seller hasn&apos;t answered a probe recently. It stays listed
              while the data is still useful.
            </div>
          )}

          {seller.status === "unreachable" && (
            <div className="avero-plan-card rounded-[16px] px-4 py-3 text-[13px] text-[var(--text-secondary)]">
              Endpoint is currently unreachable during scheduled probes.
              Historical observations and attributed settlements remain on record.
            </div>
          )}

          {/* Probe panel */}
          <section className="avero-card rounded-[20px] p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-[18px] font-semibold tracking-tight text-[var(--text)]">
                  Latest probe verification
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Automated HTTP probe confirming live x402 payment requirements.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChallengeOpen(true)}
                className="avero-btn-primary inline-flex h-10 shrink-0 items-center gap-2 rounded-[12px] px-4 text-xs font-semibold whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                <span>Show the 402 challenge</span>
              </button>
            </div>

            <dl className="mt-5 grid grid-cols-2 divide-y divide-[var(--border)] border-t border-[var(--border)] pt-4 sm:grid-cols-4 sm:divide-y-0">
              <div className="py-2 sm:py-0">
                <dt className="text-xs text-[var(--text-muted)]">Last probed</dt>
                <dd
                  className="mt-1 font-mono text-sm font-medium text-[var(--text)] tabular-nums"
                  title={probe?.probedAt ?? undefined}
                >
                  {probe ? formatRelativeTime(probe.probedAt) : "—"}
                </dd>
              </div>
              <div className="py-2 sm:py-0">
                <dt className="text-xs text-[var(--text-muted)]">HTTP status</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-[var(--text)] tabular-nums">
                  {probe && probe.httpStatus > 0 ? probe.httpStatus : "—"}
                </dd>
              </div>
              <div className="py-2 sm:py-0">
                <dt className="text-xs text-[var(--text-muted)]">Latency</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-[var(--text)] tabular-nums">
                  {probe ? `${formatCount(probe.latencyMs)} ms` : "—"}
                </dd>
              </div>
              <div className="py-2 sm:py-0">
                <dt className="text-xs text-[var(--text-muted)]">Challenge valid</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-[var(--text)]">
                  {probe ? (probe.challengeValid ? "true" : "false") : "—"}
                </dd>
              </div>
            </dl>

            {probe?.error && (
              <div className="mt-4 rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--warning)]">
                {probe.error}
              </div>
            )}
          </section>

          {/* Price history */}
          <section>
            <h2 className="mb-3 text-[18px] font-semibold tracking-tight text-[var(--text)]">
              Price history
            </h2>
            <PriceHistoryChart history={seller.priceHistory} />
          </section>

          {/* Seller settlements */}
          <section>
            <h2 className="mb-3 text-[18px] font-semibold tracking-tight text-[var(--text)]">
              Attributed settlements
            </h2>
            <SettlementsTable
              settlements={settlements}
              hideSellerColumn
              emptyBody="No attributed settlements recorded for this seller yet."
            />
          </section>
        </div>

        {/* Sticky Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="avero-card rounded-[20px] p-5">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Per-request price
            </div>
            <div className="mt-1">
              <PriceTag price={seller.price} size="lg" />
            </div>

            <dl className="mt-5 space-y-3 border-t border-[var(--border)] pt-4 font-mono text-xs">
              <div>
                <dt className="text-[var(--text-muted)]">Pay to</dt>
                <dd className="mt-1">
                  <CopyableAddress value={seller.payTo} kind="account" />
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Endpoint</dt>
                <dd className="mt-1 break-all text-[var(--text)]">
                  <ExternalLink href={seller.endpoint}>{seller.endpoint}</ExternalLink>
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[var(--text-secondary)]">
                <span>scheme: {seller.scheme}</span>
                <span aria-hidden="true">·</span>
                <span>x402 v{seller.x402Version}</span>
                <span aria-hidden="true">·</span>
                <span>{networkLabel(seller.network).toLowerCase()}</span>
              </div>
            </dl>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-4">
              <div>
                <div className="text-xs text-[var(--text-muted)]">Payments</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--text)] tabular-nums">
                  {seller.settlements.txCount > 0 || seller.settlements.lastSettlementAt
                    ? formatCount(seller.settlements.txCount)
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Unique payers</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--text)] tabular-nums">
                  {seller.settlements.uniquePayers > 0
                    ? formatCount(seller.settlements.uniquePayers)
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Volume</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--text)] tabular-nums">
                  {seller.settlements.volumeByAsset.length > 0
                    ? seller.settlements.volumeByAsset
                        .map((v) => formatCompactVolume(v.amount, v.asset.code))
                        .join(" · ")
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Last settlement</div>
                <div
                  className="mt-0.5 font-mono text-sm font-semibold text-[var(--text)] tabular-nums"
                  title={seller.settlements.lastSettlementAt ?? undefined}
                >
                  {formatRelativeTime(seller.settlements.lastSettlementAt)}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={copyEndpoint}
                className="avero-btn-secondary inline-flex h-9 w-full items-center justify-center gap-2 rounded-[12px] px-3 text-xs font-medium"
              >
                {copiedEndpoint ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--success)]" strokeWidth={1.75} />
                    <span>Copied endpoint</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Copy endpoint</span>
                  </>
                )}
              </button>

              <ExternalLink
                href={stellarExpertAccountUrl(seller.network, seller.payTo)}
                className="inline-flex h-9 w-full items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              >
                View on Stellar Expert
              </ExternalLink>

              {(seller.repoUrl || seller.docsUrl) && (
                <div className="flex items-center gap-2 pt-1">
                  {seller.repoUrl && (
                    <ExternalLink
                      href={seller.repoUrl}
                      className="inline-flex h-8 flex-1 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                    >
                      Repo
                    </ExternalLink>
                  )}
                  {seller.docsUrl && (
                    <ExternalLink
                      href={seller.docsUrl}
                      className="inline-flex h-8 flex-1 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                    >
                      Docs
                    </ExternalLink>
                  )}
                </div>
              )}
            </div>
          </div>

          {seller.isSelf && (
            <div className="avero-plan-card rounded-[16px] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              This is Waypoint&apos;s own listing. It is probed by the same worker
              as every other seller.
            </div>
          )}
        </aside>
      </div>

      <ChallengeDialog
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        sellerName={seller.name}
        probedAt={probe?.probedAt}
        challenge={probe?.challenge}
        challengeRaw={probe?.challengeRaw}
        challengeSource={probe?.challengeSource}
      />
    </div>
  );
}
