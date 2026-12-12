import React from "react";

export function MockBanner({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 border-b border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 py-1.5 text-center font-mono text-xs font-medium text-[var(--accent)] backdrop-blur-md"
    >
      Development data — not real settlements
    </div>
  );
}
