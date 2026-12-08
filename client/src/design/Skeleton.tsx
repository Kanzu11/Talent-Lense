import type { CandidateStatus } from "../shared/index.js";
import clsx from "clsx";

export function SkeletonLine({
  className,
  width,
}: {
  className?: string;
  width?: string;
}) {
  return (
    <div
      style={width ? { width } : undefined}
      className={clsx("skeleton-shimmer h-3.5 rounded-md", className)}
    />
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={clsx("skeleton-shimmer rounded-xl", className)} />;
}

export function JobsListSkeleton() {
  return (
    <div className="space-y-4">
      <div className="surface-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
        {[1, 2, 3].map((row) => (
          <div
            key={row}
            className="p-4 sm:p-5 flex items-center justify-between gap-4"
          >
            <div className="space-y-2 flex-1 min-w-0">
              <SkeletonLine className="h-4.5 w-56 max-w-full" />
              <div className="flex items-center gap-2">
                <SkeletonLine className="h-3 w-24" />
                <SkeletonLine className="h-3 w-20" />
              </div>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <SkeletonBlock className="h-6 w-20 rounded-md" />
              <SkeletonBlock className="h-6 w-16 rounded-md" />
            </div>
            <SkeletonBlock className="h-10 w-10 rounded-full shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function JobRankingSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <SkeletonLine className="h-3 w-20" />
        <SkeletonLine className="h-7 w-80 max-w-full" />
        <SkeletonLine className="h-3.5 w-64 max-w-full" />
      </div>

      <SkeletonBlock className="h-18 w-full rounded-xl" />

      <div className="liquid-glass rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SkeletonBlock className="h-7 w-16 rounded-full" />
          <SkeletonBlock className="h-7 w-24 rounded-full" />
          <SkeletonBlock className="h-7 w-24 rounded-full" />
        </div>
        <SkeletonBlock className="h-8.5 w-full sm:w-64 rounded-full" />
      </div>

      <div className="surface-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
        {[1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <SkeletonBlock className="h-10 w-10 rounded-full shrink-0" />
              <div className="space-y-2 flex-1 min-w-0">
                <SkeletonLine className="h-4 w-44 max-w-full" />
                <SkeletonLine className="h-3 w-64 max-w-full" />
              </div>
            </div>
            <SkeletonBlock className="hidden sm:block h-6 w-24 rounded-md shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CandidateDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4 flex-1 min-w-0">
            <SkeletonBlock className="h-[58px] w-[58px] rounded-full shrink-0" />
            <div className="space-y-2 flex-1 min-w-0">
              <SkeletonLine className="h-3 w-36" />
              <SkeletonLine className="h-7 w-60 max-w-full" />
              <SkeletonLine className="h-3.5 w-72 max-w-full" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SkeletonBlock className="h-8 w-24 rounded-lg" />
            <SkeletonBlock className="h-8 w-32 rounded-lg" />
          </div>
        </div>
        <div className="pt-4 border-t border-[var(--border-hairline)] flex items-center gap-2">
          <SkeletonBlock className="h-9 w-48 rounded-full" />
          <SkeletonBlock className="h-9 w-40 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-4">
          {[1, 2, 3].map((card) => (
            <div key={card} className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex justify-between">
                <SkeletonLine className="h-4 w-48" />
                <SkeletonLine className="h-4 w-12" />
              </div>
              <SkeletonLine className="h-3 w-full" />
              <SkeletonLine className="h-3 w-4/5" />
              <SkeletonBlock className="h-14 w-full rounded-xl" />
            </div>
          ))}
        </div>

        <div className="hidden lg:block lg:col-span-6 surface-card rounded-2xl p-4 space-y-2.5">
          <SkeletonLine className="h-4 w-52 mb-3" />
          {Array.from({ length: 12 }).map((_, idx) => (
            <SkeletonLine
              key={idx}
              className="h-3"
              width={`${68 + ((idx * 17) % 28)}%`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function CompareMatrixSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <SkeletonLine className="h-3 w-28" />
        <SkeletonLine className="h-7 w-72 max-w-full" />
      </div>
      <div className="liquid-glass rounded-2xl p-4 grid grid-cols-2 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((col) => (
          <div key={col} className="flex items-center justify-between gap-2">
            <div className="space-y-2 flex-1">
              <SkeletonLine className="h-4 w-28" />
              <SkeletonLine className="h-3 w-20" />
            </div>
            <SkeletonBlock className="h-11 w-11 rounded-full shrink-0" />
          </div>
        ))}
      </div>
      {[1, 2, 3].map((row) => (
        <div key={row} className="surface-card rounded-2xl p-5 space-y-3">
          <SkeletonLine className="h-4 w-48" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SkeletonBlock className="h-24 w-full" />
            <SkeletonBlock className="h-24 w-full" />
            <SkeletonBlock className="hidden sm:block h-24 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

const PIPELINE_STAGE_META: Record<
  Exclude<CandidateStatus, "done" | "failed">,
  { label: string; pct: number }
> = {
  queued: { label: "Waiting to start", pct: 12 },
  parsing: { label: "Reading resume", pct: 30 },
  embedding: { label: "Organizing experience & skills", pct: 52 },
  evaluating: { label: "Matching against requirements", pct: 76 },
  generating_guide: { label: "Preparing interview guide", pct: 92 },
};

export function PipelineProgressIndicator({
  status,
  compact = false,
}: {
  status: CandidateStatus;
  compact?: boolean;
}) {
  if (status === "done" || status === "failed") return null;
  const meta = PIPELINE_STAGE_META[status];

  return (
    <div className={clsx("space-y-1.5", compact ? "min-w-[155px] max-w-[210px]" : "w-full")}>
      <div className="flex items-center justify-between gap-2 text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)]">
          <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse shrink-0" />
          <span className="truncate">{meta.label}</span>
        </span>
        <span className="font-mono-code text-[10.5px] text-[var(--ink-tertiary)] tabular-nums shrink-0">
          {meta.pct}%
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-[var(--accent-soft)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
          style={{
            width: `${meta.pct}%`,
            transitionTimingFunction: "var(--ease-spring)",
          }}
        />
      </div>
    </div>
  );
}
