import React from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[12px] bg-[var(--surface-subtle)] ${className}`}
    />
  );
}

export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = "md",
}: {
  value: T;
  onChange: (next: T) => void;
  options: Array<TabOption<T>>;
  ariaLabel: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`whitespace-nowrap shrink-0 rounded-[10px] font-medium transition-all duration-150 ${
              size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-[13px]"
            } ${
              active
                ? "bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-card)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text)]"
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className="ml-1.5 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
