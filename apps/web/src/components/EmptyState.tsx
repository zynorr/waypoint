import React from "react";
import { Link } from "../lib/router";

export function EmptyState({
  heading,
  body,
  action,
}: {
  heading: string;
  body: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="avero-card animate-data-in rounded-[20px] px-6 py-14 text-center">
      <h3 className="text-base font-semibold tracking-tight text-[var(--text)]">
        {heading}
      </h3>
      <p className="mx-auto mt-2 max-w-[52ch] text-sm text-[var(--text-secondary)]">
        {body}
      </p>
      {action && (
        <div className="mt-6">
          <Link
            href={action.href}
            className="avero-btn-secondary inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-medium"
          >
            {action.label}
          </Link>
        </div>
      )}
    </div>
  );
}
