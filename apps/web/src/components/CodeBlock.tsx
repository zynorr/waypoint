import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useToast } from "./ui/Toast";

type Language = "json" | "ts" | "bash" | "text";

function highlightLine(line: string, language: Language): React.ReactNode {
  if (language === "json") {
    const keyVal = line.match(/^(\s*)"([^"]+)"(\s*:\s*)(.*)$/);
    if (keyVal) {
      const [, indent, key, colon, rest] = keyVal;
      return (
        <>
          <span>{indent}</span>
          <span className="text-[#8B8EFF]">&quot;{key}&quot;</span>
          <span className="text-[var(--console-muted)]">{colon}</span>
          <span className="text-[var(--console-text)]">{rest}</span>
        </>
      );
    }
  }
  if (language === "bash" && line.trimStart().startsWith("#")) {
    return <span className="text-[var(--console-muted)]">{line}</span>;
  }
  if (language === "ts" && line.trimStart().startsWith("//")) {
    return <span className="text-[var(--console-muted)]">{line}</span>;
  }
  return line;
}

export function CodeBlock({
  code,
  language = "text",
  label,
}: {
  code: string;
  language?: Language;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const { showToast } = useToast();

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    showToast("Copied snippet");
    window.setTimeout(() => setCopied(false), 1500);
  };

  const lines = code.split("\n");

  return (
    <div className="overflow-hidden rounded-[16px] border border-[var(--console-border)] bg-[var(--console-bg)] text-[var(--console-text)] shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between border-b border-[var(--console-border)] bg-[var(--console-surface)] px-4 py-2.5">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--console-muted)]">
          {label ?? language}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={label ? `Copy ${label}` : `Copy ${language} snippet`}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--console-border)] bg-[var(--console-bg)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--console-muted)] transition-colors duration-150 hover:border-[#8B8EFF]/50 hover:text-[var(--console-text)]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#34D399]" strokeWidth={1.75} />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-6 text-[var(--console-text)]">
        <code>
          {lines.map((line, i) => (
            <div key={i}>{highlightLine(line, language)}</div>
          ))}
        </code>
      </pre>
    </div>
  );
}
