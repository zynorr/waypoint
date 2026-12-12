import React from "react";
import { ArrowUpRight } from "lucide-react";
import {
  formatCount,
  formatRelativeTime,
  formatUptimeRatio,
  networkLabel,
} from "../lib/format";
import { Link } from "../lib/router";
import type { Seller } from "../lib/types";
import { PriceTag } from "./PriceTag";
import { StatusBadge } from "./StatusBadge";
import { Skeleton } from "./ui/Primitives";

export function SellerCard({ seller }: { seller: Seller }) {
  const networkText = networkLabel(seller.network).toLowerCase();
  const uptimeText = seller.uptime
    ? `uptime ${formatUptimeRatio(seller.uptime.ratio)}`
    : "uptime —";
  const txCountText =
    seller.settlements.txCount > 0 || seller.settlements.lastSettlementAt
      ? `${formatCount(seller.settlements.txCount)} payments`
      : "— payments";
  const lastProbeText = seller.latestProbe
    ? `last probe ${formatRelativeTime(seller.latestProbe.probedAt)}`
    : "last probe —";

  return (
    <Link
      href={`/registry/${seller.id}`}
      className="avero-card avero-card-interactive group relative flex min-w-0 flex-col justify-between rounded-[20px] p-5 sm:p-6"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 truncate text-[17px] font-semibold tracking-tight text-[var(--text)] transition-colors duration-150 group-hover:text-[var(--accent)]">
            {seller.name}
          </h3>
          <StatusBadge status={seller.status} />
        </div>

        <p className="mt-2 line-clamp-2 min-h-[2.625rem] text-[13.5px] leading-[1.55] text-[var(--text-secondary)]">
          {seller.description}
        </p>

        <div className="mt-5 flex items-baseline justify-between gap-3">
          <PriceTag price={seller.price} size="lg" />
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)] transition-colors duration-150 group-hover:border-[var(--accent-border)] group-hover:bg-[var(--accent-tint)] group-hover:text-[var(--accent)]">
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-xs text-[var(--text-muted)]">
          <span>{seller.category}</span>
          <span aria-hidden="true">·</span>
          <span>{networkText}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{uptimeText}</span>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5 font-mono text-xs text-[var(--text-muted)]">
        <span className="tabular-nums">{txCountText}</span>
        <span
          className="tabular-nums"
          title={seller.latestProbe?.probedAt ?? undefined}
        >
          {lastProbeText}
        </span>
      </div>
    </Link>
  );
}

export function SellerCardSkeleton() {
  return (
    <div className="avero-card rounded-[20px] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="mt-3 space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      <Skeleton className="mt-5 h-6 w-28" />
      <Skeleton className="mt-3 h-3.5 w-48" />
      <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3.5 w-24" />
      </div>
    </div>
  );
}
