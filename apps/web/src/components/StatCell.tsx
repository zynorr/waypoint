import React from "react";

export function StatCell({
  label,
  value,
  footnote,
  className = "",
}: {
  label: string;
  value: string | number | null | undefined;
  footnote?: string;
  className?: string;
}) {
  const display =
    value === null || value === undefined || value === "" ? "—" : String(value);

  return (
    <div className={`px-5 py-4 sm:px-6 sm:py-5 ${className}`}>
      <div className="text-[13px] font-medium text-[var(--text-muted)]">{label}</div>
      <div className="mt-1.5 font-mono text-[26px] font-semibold tracking-tight text-[var(--text)] tabular-nums">
        {display}
      </div>
      {footnote && (
        <div className="mt-1 font-mono text-xs text-[var(--text-muted)]">{footnote}</div>
      )}
    </div>
  );
}
