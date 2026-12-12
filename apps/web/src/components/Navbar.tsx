import React, { useState } from "react";
import { Menu } from "lucide-react";
import { Link, useRouter } from "../lib/router";
import { Sheet } from "./ui/Sheet";

const NAV_ITEMS = [
  { label: "Overview", href: "/" },
  { label: "Registry", href: "/registry" },
  { label: "Settlements", href: "/settlements" },
  { label: "Docs", href: "/docs" },
];

export function WaypointMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2.25L14.5 9.5L21.75 12L14.5 14.5L12 21.75L9.5 14.5L2.25 12L9.5 9.5L12 2.25Z"
        fill="currentColor"
      />
      <circle cx="12" cy="12" r="2.2" fill="var(--surface)" />
    </svg>
  );
}

export function Navbar({ bannerOffset = false }: { bannerOffset?: boolean }) {
  const { pathname } = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname === "";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <header
        className={`sticky z-40 mx-auto w-full max-w-[940px] px-4 transition-all duration-150 sm:px-6 ${
          bannerOffset ? "top-[42px]" : "top-3"
        }`}
      >
        <div className="flex h-14 items-center justify-between gap-4 rounded-[20px] border border-[var(--border)] bg-[var(--nav-glass)] px-3.5 shadow-[var(--shadow-card)] backdrop-blur-md sm:px-4">
          {/* Zone 1: Brand */}
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[15px] font-semibold tracking-tight text-[var(--text)] transition-opacity duration-150 hover:opacity-85"
          >
            <span className="avero-tag-chip inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[var(--text)]">
              <WaypointMark className="h-4 w-4 text-[var(--accent)]" />
            </span>
            <span>Waypoint</span>
          </Link>

          {/* Zone 2: Center navigation links */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap shrink-0 rounded-[10px] px-3 py-1.5 text-[14px] font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[var(--accent-tint)] text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Primary CTA + Mobile trigger */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={pathname === "/registry" ? "/settlements" : "/registry"}
              className="avero-btn-primary hidden h-9 items-center justify-center rounded-[12px] px-4 text-[13px] font-semibold whitespace-nowrap sm:inline-flex"
            >
              {pathname === "/registry" ? "View ledger →" : "Browse registry →"}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text)] md:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      <Sheet
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="Navigation"
      >
        <div className="space-y-6">
          <nav aria-label="Mobile" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-[12px] px-3.5 py-2.5 text-[15px] font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[var(--accent-tint)] text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[var(--border)] pt-5">
            <Link
              href={pathname === "/registry" ? "/settlements" : "/registry"}
              onClick={() => setMobileOpen(false)}
              className="avero-btn-primary inline-flex h-10 w-full items-center justify-center rounded-[14px] px-4 text-[13px] font-semibold whitespace-nowrap"
            >
              {pathname === "/registry" ? "View ledger →" : "Browse registry →"}
            </Link>
          </div>
        </div>
      </Sheet>
    </>
  );
}
