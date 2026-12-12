import React from "react";
import { EmptyState } from "../components/EmptyState";
import { ErrorPanel } from "../components/ErrorPanel";
import { SellerCard, SellerCardSkeleton } from "../components/SellerCard";
import { SettlementsTable } from "../components/SettlementsTable";
import { StatusBadge } from "../components/StatusBadge";
import { MOCK_SELLERS } from "../lib/mock-data";
import { Link } from "../lib/router";

export function DevStatesPage() {
  const verifiedSeller = MOCK_SELLERS[0];
  const staleSeller = MOCK_SELLERS.find((s) => s.status === "stale") ?? MOCK_SELLERS[0];
  const unreachableSeller =
    MOCK_SELLERS.find((s) => s.status === "unreachable") ?? MOCK_SELLERS[0];

  return (
    <div className="mx-auto max-w-[1120px] px-5 pt-8 sm:px-8 sm:pt-12">
      <h1 className="avero-heading-grad text-[34px] font-semibold tracking-[-0.03em]">
        UI states reference
      </h1>
      <p className="mt-1.5 text-[15px] text-[var(--text-secondary)]">
        Inspect every required state directly or via{" "}
        <code className="font-mono text-xs text-[var(--text)]">?state=</code>{" "}
        query parameters on live routes.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { label: "Registry loading", href: "/registry?state=loading" },
          { label: "Registry empty", href: "/registry?state=empty" },
          { label: "Registry error", href: "/registry?state=error" },
          { label: "Registry partial", href: "/registry?state=partial" },
          { label: "Seller stale", href: "/registry/soroban-footprint-estimator?state=stale" },
          { label: "Seller unreachable", href: "/registry/soroban-footprint-estimator?state=unreachable" },
          { label: "Settlements empty", href: "/settlements?state=empty" },
          { label: "Settlements error", href: "/settlements?state=error" },
          { label: "No mock / API off", href: "/registry?mock=0" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="avero-card rounded-[12px] px-3 py-1.5 font-mono text-xs text-[var(--text)] transition-colors duration-150 hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
          >
            {item.label}
          </Link>
        ))}
      </div>

      <div className="mt-10 space-y-10">
        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold text-[var(--text)]">
            StatusBadge variants
          </h2>
          <div className="avero-card flex flex-wrap items-center gap-3 rounded-[18px] p-4">
            <StatusBadge status="verified" />
            <StatusBadge status="stale" />
            <StatusBadge status="unreachable" />
            <StatusBadge status="pending" />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold text-[var(--text)]">
            Loading skeletons
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SellerCardSkeleton />
            <SellerCardSkeleton />
            <SellerCardSkeleton />
          </div>
          <SettlementsTable settlements={[]} loading skeletonRows={3} />
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <EmptyState
            heading="No sellers indexed yet."
            body="Waypoint lists a seller only after probing it and receiving a valid 402 challenge. Nothing has passed that check on this network."
            action={{ label: "Read how verification works →", href: "/docs#listing" }}
          />
          <EmptyState
            heading="No settlements attributed yet."
            body="Attribution requires a facilitator that publishes its signers. Nothing has been matched on this network."
          />
        </section>

        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold text-[var(--text)]">
            Inline API error
          </h2>
          <ErrorPanel detail="Failed to reach configured indexer endpoint." onRetry={() => {}} />
        </section>

        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold text-[var(--text)]">
            Verified, stale, and unreachable cards
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SellerCard seller={verifiedSeller} />
            <SellerCard seller={staleSeller} />
            <SellerCard seller={unreachableSeller} />
          </div>
        </section>
      </div>
    </div>
  );
}
