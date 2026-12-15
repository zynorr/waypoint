import React from "react";
import { ArrowUp, Compass, Github } from "lucide-react";
import { getDataSource } from "../lib/api";
import { SNAPSHOT_RECORDED_AT } from "../lib/snapshot-data";
import { Link } from "../lib/router";
import { ExternalLink } from "./ExternalLink";

export function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const snapshotLabel = `${SNAPSHOT_RECORDED_AT.slice(0, 16).replace("T", " ")} UTC`;
  // Name the source the page is actually reading. A "live" claim backed by a
  // frozen file would be the one dishonest sentence on the site, and calling
  // invented records a "snapshot" would be the same mistake in reverse.
  const source = getDataSource();
  const sourceLine =
    source === "api"
      ? "Live index — served by the Waypoint API."
      : source === "mock"
        ? "Development data — invented records, not real settlements."
        : `Index snapshot recorded ${snapshotLabel}.`;

  return (
    <footer className="mt-20 border-t border-[var(--border)] bg-[var(--surface)]/55 pt-14 pb-10">
      <div className="mx-auto w-full max-w-[1120px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-x-7 gap-y-2 text-[15px] font-medium text-[var(--text)]"
          >
            <Link
              href="/registry"
              className="transition-colors duration-150 hover:text-[var(--accent)]"
            >
              Registry
            </Link>
            <Link
              href="/settlements"
              className="transition-colors duration-150 hover:text-[var(--accent)]"
            >
              Settlements
            </Link>
            <Link
              href="/docs"
              className="transition-colors duration-150 hover:text-[var(--accent)]"
            >
              Docs
            </Link>
            <ExternalLink
              href="https://stellar.expert/explorer/testnet"
              className="text-[var(--text)] hover:text-[var(--accent)]"
            >
              Stellar Expert
            </ExternalLink>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="https://github.com/zynorr/waypoint"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Waypoint on GitHub"
              className="avero-tag-chip inline-flex h-10 w-10 items-center justify-center rounded-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--accent)]"
            >
              <Github className="h-4 w-4" strokeWidth={1.75} />
            </a>
            <a
              href="https://stellar.expert/explorer/testnet"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Stellar Expert Explorer"
              className="avero-tag-chip inline-flex h-10 w-10 items-center justify-center rounded-[12px] text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--accent)]"
            >
              <Compass className="h-4 w-4" strokeWidth={1.75} />
            </a>
          </div>
        </div>

        <p className="mt-5 text-[13px] text-[var(--text-muted)]">
          Probe-verified x402 seller registry &amp; on-chain settlement attribution. Built for Stellar Hacks: Full Orbit · {sourceLine}
        </p>

        {/* Oversized translucent Avero-style brand wordmark */}
        <div
          aria-hidden="true"
          className="relative mt-10 select-none overflow-hidden text-center"
        >
          <div className="text-[clamp(64px,16vw,210px)] font-bold leading-[0.84] tracking-[-0.045em] text-[var(--wordmark-ink)]">
            Waypoint
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-3 border-t border-[var(--border)] pt-6 text-[13px] text-[var(--text-muted)] sm:flex-row sm:items-center">
          <span>Waypoint · Probe-verified x402 attribution on Stellar.</span>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 self-start font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--accent)] sm:self-auto"
          >
            <span>Back to top</span>
            <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </footer>
  );
}
