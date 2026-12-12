import React from "react";

export function ExternalLink({
  href,
  children,
  className = "",
  onClick,
  ariaLabel,
  title,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  ariaLabel?: string;
  title?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      className={`inline-flex items-center gap-1 transition-colors duration-150 hover:text-[var(--text)] ${className}`}
    >
      <span>{children}</span>
      <span aria-hidden="true" className="text-[0.9em]">
        ↗
      </span>
    </a>
  );
}
