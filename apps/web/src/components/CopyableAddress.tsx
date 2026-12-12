import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { truncateAddress, truncateHash } from "../lib/format";
import { useToast } from "./ui/Toast";

export function CopyableAddress({
  value,
  kind = "account",
  className = "",
}: {
  value: string | null | undefined;
  kind?: "account" | "hash" | "contract";
  className?: string;
}) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  if (!value) {
    return <span className="font-mono text-[13px] text-[var(--text-muted)]">—</span>;
  }

  const display = kind === "hash" ? truncateHash(value) : truncateAddress(value);

  const handleCopy = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    showToast(`Copied ${kind}: ${display}`);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[13px] ${className}`}>
      <span title={value} className="text-[var(--text)]">
        {display}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy ${kind} ${display}`}
        title={`Copy ${value}`}
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[var(--success)]" strokeWidth={1.5} />
        ) : (
          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
        )}
      </button>
    </span>
  );
}
