import clsx from "clsx";
import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "accent" | "high" | "mid" | "low";

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  const styles: Record<BadgeTone, string> = {
    neutral:
      "bg-[var(--bg-surface-muted)] text-[var(--ink-secondary)] border-[var(--border-hairline)]",
    accent:
      "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]",
    high: "bg-[var(--band-high-bg)] text-[var(--band-high-fg)] border-[var(--band-high-border)]",
    mid: "bg-[var(--band-mid-bg)] text-[var(--band-mid-fg)] border-[var(--band-mid-border)]",
    low: "bg-[var(--band-low-bg)] text-[var(--band-low-fg)] border-[var(--band-low-border)]",
  };

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11.5px] font-medium border leading-tight",
        styles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

