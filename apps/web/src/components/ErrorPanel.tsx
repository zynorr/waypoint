import React from "react";
import { RotateCw } from "lucide-react";

export function ErrorPanel({
  message = "Couldn't reach the indexer.",
  detail,
  onRetry,
}: {
  message?: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="avero-card animate-data-in flex flex-col items-start justify-between gap-4 rounded-[20px] border-[var(--border-strong)] px-5 py-4 sm:flex-row sm:items-center"
    >
      <div>
        <div className="text-sm font-semibold text-[var(--text)]">{message}</div>
        {detail && (
          <div className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
            {detail}
          </div>
        )}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="avero-btn-secondary inline-flex h-9 shrink-0 items-center gap-2 rounded-[12px] px-3.5 text-[13px] font-medium"
        >
          <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
