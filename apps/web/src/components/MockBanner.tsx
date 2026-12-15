import React from "react";

/**
 * The banner distinguishes two very different things:
 *
 *  - recorded index data (real chain data, frozen at build time)
 *  - invented sample data (opt-in, for exercising UI states)
 *
 * Calling both "development data" would undersell the first and over-credit the
 * second, so the caller supplies the wording.
 */
export function MockBanner({ visible, message }: { visible: boolean; message: string }) {
  if (!visible) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 border-b border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 py-1.5 text-center font-mono text-xs font-medium text-[var(--accent)] backdrop-blur-md"
    >
      {message}
    </div>
  );
}
