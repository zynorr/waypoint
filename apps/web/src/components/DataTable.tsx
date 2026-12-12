import React from "react";
import { Skeleton } from "./ui/Primitives";

export interface Column<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  wrap?: boolean;
  className?: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  skeletonRows = 6,
  emptySlot,
  onRowClick,
  ariaLabel,
}: {
  columns: Array<Column<T>>;
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  skeletonRows?: number;
  emptySlot?: React.ReactNode;
  onRowClick?: (row: T) => void;
  ariaLabel?: string;
}) {
  if (!loading && rows.length === 0 && emptySlot) {
    return <>{emptySlot}</>;
  }

  return (
    <div className="avero-card w-full max-w-full overflow-hidden rounded-[20px]">
      <div className="w-full max-w-full overflow-x-auto [contain:layout]">
        <table aria-label={ariaLabel} className="w-full border-collapse text-left text-[12px]">
          <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)]">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`h-10 whitespace-nowrap px-1.5 font-mono text-[10.5px] font-medium uppercase tracking-wider text-[var(--text-muted)] ${
                    col.align === "right" ? "text-right" : "text-left"
                  } ${col.className ?? ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading
              ? Array.from({ length: skeletonRows }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="h-12">
                    {columns.map((col) => (
                      <td key={col.key} className="px-1.5 py-2.5">
                        <Skeleton className="h-4 w-full max-w-[120px]" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`h-12 transition-colors duration-150 ${
                      onRowClick
                        ? "cursor-pointer hover:bg-[var(--surface-hover)]"
                        : "hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`${col.wrap ? "whitespace-normal" : "whitespace-nowrap"} px-1.5 py-2.5 ${
                          col.align === "right" ? "text-right" : "text-left"
                        } ${col.className ?? ""}`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
