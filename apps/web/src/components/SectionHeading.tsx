import React from "react";
import { Link } from "../lib/router";

export function SectionHeading({
  index,
  title,
  subtitle,
  action,
  className = "",
}: {
  index?: string;
  title: string;
  subtitle?: string;
  action?: { label: string; href: string };
  className?: string;
}) {
  return (
    <div className={`flex flex-col justify-between gap-3 sm:flex-row sm:items-end ${className}`}>
      <div>
        {index && (
          <div className="mb-1.5 font-mono text-xs font-medium text-[var(--accent)]">
            {index}
          </div>
        )}
        <h2 className="avero-heading-grad text-[28px] font-semibold tracking-[-0.03em] leading-[1.12] sm:text-[34px]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-2 max-w-[58ch] text-[15px] text-[var(--text-secondary)]">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <Link
          href={action.href}
          className="avero-btn-secondary inline-flex h-9 shrink-0 items-center justify-center self-start rounded-[12px] px-4 text-[13px] font-medium whitespace-nowrap sm:self-auto"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
