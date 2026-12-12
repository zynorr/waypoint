import React from "react";
import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatAmount } from "../lib/format";
import type { PriceQuote } from "../lib/types";

export function PriceHistoryChart({
  history,
}: {
  history: Array<{ observedAt: string; price: PriceQuote }>;
}) {
  if (!history || history.length < 2) {
    return (
      <div className="avero-card flex h-[176px] items-center justify-center rounded-[18px] px-4 font-mono text-xs text-[var(--text-muted)]">
        Not enough observations yet
      </div>
    );
  }

  const assetCode = history[history.length - 1]?.price.asset.code ?? "USDC";
  const chartData = history.map((point) => ({
    observedAt: point.observedAt,
    dateLabel: new Date(point.observedAt).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    amount: Number(point.price.amount),
    rawAmount: point.price.amount,
  }));

  const baseline = chartData[0]?.amount ?? 0;

  return (
    <div className="avero-card h-[176px] w-full rounded-[18px] px-4 py-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
          <XAxis
            dataKey="dateLabel"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--text-muted)", fontSize: 12, fontFamily: "JetBrains Mono" }}
          />
          <YAxis
            width={64}
            axisLine={false}
            tickLine={false}
            domain={["auto", "auto"]}
            tickFormatter={(val: number) => `${val}`}
            tick={{ fill: "var(--text-muted)", fontSize: 12, fontFamily: "JetBrains Mono" }}
          />
          <ReferenceLine
            y={baseline}
            stroke="var(--border-strong)"
            strokeDasharray="3 3"
          />
          <Tooltip
            cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const item = payload[0]?.payload as {
                observedAt: string;
                rawAmount: string;
              };
              return (
                <div className="rounded-[12px] border border-[var(--console-border)] bg-[var(--console-bg)] px-3 py-2 font-mono text-xs text-[var(--console-text)] shadow-lg">
                  <div>{formatAmount(item.rawAmount, assetCode)}</div>
                  <div className="text-[var(--console-muted)]">
                    {new Date(item.observedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                </div>
              );
            }}
          />
          <Line
            type="stepAfter"
            dataKey="amount"
            stroke="var(--accent)"
            strokeWidth={2}
            dot={{ r: 3.5, fill: "var(--accent)", strokeWidth: 0 }}
            activeDot={{ r: 5, fill: "var(--accent)", strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
