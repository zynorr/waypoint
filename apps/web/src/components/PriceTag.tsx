import React from "react";
import { formatAmount } from "../lib/format";
import type { PriceQuote } from "../lib/types";

export function PriceTag({
  price,
  size = "sm",
  className = "",
}: {
  price: PriceQuote | null | undefined;
  size?: "sm" | "lg";
  className?: string;
}) {
  if (!price) {
    return (
      <span
        className={`font-mono tabular-nums text-[var(--text-muted)] ${
          size === "lg" ? "text-[20px] font-medium" : "text-[13px]"
        } ${className}`}
      >
        —
      </span>
    );
  }

  const formatted = formatAmount(price.amount, price.asset.code);

  return (
    <span
      className={`font-mono tabular-nums text-[var(--text)] ${
        size === "lg" ? "text-[20px] font-medium tracking-tight" : "text-[13px]"
      } ${className}`}
    >
      {formatted}
    </span>
  );
}
