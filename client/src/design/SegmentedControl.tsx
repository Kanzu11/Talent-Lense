import clsx from "clsx";
import type { ReactNode } from "react";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (next: T) => void;
  size?: "sm" | "md";
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={clsx(
        "inline-flex max-w-full overflow-x-auto no-scrollbar items-center p-1 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap shrink-0 transition-all duration-180 cursor-pointer",
              size === "sm"
                ? "px-2.5 py-1 text-[12px]"
                : "px-3.5 py-1.5 text-[13px]",
              active
                ? "liquid-capsule-active text-[var(--ink-primary)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            )}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                className={clsx(
                  "tabular-nums text-[11px] px-1.5 py-0.2 rounded-full",
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--ink-tertiary)]"
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

