import React, { useCallback, useEffect, useState } from "react";
import { EmptyState } from "../components/EmptyState";
import { ErrorPanel } from "../components/ErrorPanel";
import { FilterBar } from "../components/FilterBar";
import { NetworkSwitcher, useUrlNetwork } from "../components/NetworkSwitcher";
import { SellerCard, SellerCardSkeleton } from "../components/SellerCard";
import { listCategories, listSellers } from "../lib/api";
import { useRouter } from "../lib/router";
import type { Seller, SellerSort } from "../lib/types";

export function RegistryPage({
  onMockDetected,
}: {
  onMockDetected: (isMock: boolean) => void;
}) {
  const { search } = useRouter();
  const [network] = useUrlNetwork();

  const params = new URLSearchParams(search);
  const q = params.get("q") ?? "";
  const category = params.getAll("category").filter(Boolean);
  const asset = params.get("asset") ?? "";
  const sort = (params.get("sort") as SellerSort | null) ?? "volume";

  const [categories, setCategories] = useState<string[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const categoryKey = category.join(",");

  const fetchRegistry = useCallback(() => {
    setLoading(true);
    setError(null);

    Promise.all([
      listCategories().catch(() => []),
      listSellers({
        q: q || undefined,
        category: categoryKey ? categoryKey.split(",") : undefined,
        network,
        asset: asset || undefined,
        sort,
      }),
    ])
      .then(([cats, paged]) => {
        setCategories(cats);
        setSellers(paged.items);
        if (paged.items.some((item) => item._mock)) {
          onMockDetected(true);
        }
      })
      .catch((err: unknown) => {
        setSellers([]);
        setError(err instanceof Error ? err.message : "Failed to load registry");
      })
      .finally(() => setLoading(false));
  }, [asset, categoryKey, network, onMockDetected, q, sort]);

  useEffect(() => {
    fetchRegistry();
  }, [fetchRegistry]);

  return (
    <div className="mx-auto max-w-[1120px] space-y-8 px-5 pt-8 sm:px-8 sm:pt-12">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="avero-heading-grad text-[34px] font-semibold tracking-[-0.03em] sm:text-[42px]">
            Registry
          </h1>
          <p className="mt-1.5 text-[15px] text-[var(--text-secondary)]">
            Every seller here answered a real 402 challenge.
          </p>
        </div>
        <NetworkSwitcher size="sm" />
      </div>

      <div className="avero-card rounded-[20px] p-4 sm:p-5">
        <FilterBar
          categories={categories}
          resultCount={!loading && !error ? sellers.length : undefined}
        />
      </div>

      <div>
        {error ? (
          <ErrorPanel detail={error} onRetry={fetchRegistry} />
        ) : loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SellerCardSkeleton key={idx} />
            ))}
          </div>
        ) : sellers.length === 0 ? (
          <EmptyState
            heading="No sellers indexed yet."
            body="Waypoint lists a seller only after probing it and receiving a valid 402 challenge. Nothing has passed that check on this network."
            action={{
              label: "Read how verification works →",
              href: "/docs#listing",
            }}
          />
        ) : (
          <div className="animate-data-in grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sellers.map((seller) => (
              <SellerCard key={seller.id} seller={seller} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
