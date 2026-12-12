import React, { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useRouter } from "../lib/router";
import type { SellerSort } from "../lib/types";

const ASSET_OPTIONS = ["", "USDC", "EURC", "XLM", "USDT0", "PYUSD"];

export function FilterBar({
  categories,
  availableAssets = ASSET_OPTIONS,
  resultCount,
}: {
  categories: string[];
  availableAssets?: string[];
  resultCount?: number;
}) {
  const { search, setSearchParams } = useRouter();
  const params = new URLSearchParams(search);

  const urlQ = params.get("q") ?? "";
  const urlCategories = params.getAll("category").filter(Boolean);
  const urlAsset = params.get("asset") ?? "";
  const urlSort = (params.get("sort") as SellerSort | null) ?? "volume";

  const [searchInput, setSearchInput] = useState(urlQ);

  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput === urlQ) return;
      setSearchParams((prev) => {
        if (searchInput.trim()) {
          prev.set("q", searchInput.trim());
        } else {
          prev.delete("q");
        }
        return prev;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, setSearchParams, urlQ]);

  const toggleCategory = (cat: string) => {
    setSearchParams((prev) => {
      const existing = prev.getAll("category");
      prev.delete("category");
      if (existing.includes(cat)) {
        for (const c of existing) {
          if (c !== cat) prev.append("category", c);
        }
      } else {
        for (const c of existing) prev.append("category", c);
        prev.append("category", cat);
      }
      return prev;
    });
  };

  const setAsset = (nextAsset: string) => {
    setSearchParams((prev) => {
      if (nextAsset) prev.set("asset", nextAsset);
      else prev.delete("asset");
      return prev;
    });
  };

  const setSort = (nextSort: SellerSort) => {
    setSearchParams((prev) => {
      prev.set("sort", nextSort);
      return prev;
    });
  };

  const clearAll = () => {
    setSearchInput("");
    setSearchParams((prev) => {
      prev.delete("q");
      prev.delete("category");
      prev.delete("asset");
      prev.delete("sort");
      return prev;
    });
  };

  const hasActiveFilters =
    Boolean(urlQ) || urlCategories.length > 0 || Boolean(urlAsset);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search endpoints, categories, or sellers"
            aria-label="Search sellers"
            className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] pl-10 pr-3.5 text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="registry-asset-filter">
            Filter by asset
          </label>
          <select
            id="registry-asset-filter"
            value={urlAsset}
            onChange={(e) => setAsset(e.target.value)}
            className="h-10 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] shadow-2xs transition-colors duration-150 hover:border-[var(--border-strong)]"
          >
            <option value="">All assets</option>
            {availableAssets
              .filter(Boolean)
              .map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
          </select>

          <label className="sr-only" htmlFor="registry-sort-select">
            Sort sellers
          </label>
          <select
            id="registry-sort-select"
            value={urlSort}
            onChange={(e) => setSort(e.target.value as SellerSort)}
            className="h-10 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs text-[var(--text)] shadow-2xs transition-colors duration-150 hover:border-[var(--border-strong)]"
          >
            <option value="volume">Sort: Volume</option>
            <option value="price_asc">Sort: Price ↑</option>
            <option value="recent_probe">Sort: Recent probe</option>
            <option value="uptime">Sort: Uptime</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex h-10 items-center gap-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 font-mono text-xs font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {categories.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by category"
          >
            {categories.map((cat) => {
              const active = urlCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(cat)}
                  className={`whitespace-nowrap shrink-0 rounded-[10px] border px-3 py-1 font-mono text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {resultCount !== undefined && (
          <div className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            {resultCount} {resultCount === 1 ? "seller" : "sellers"}
          </div>
        )}
      </div>
    </div>
  );
}
