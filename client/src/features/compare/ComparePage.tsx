import clsx from "clsx";
import { AlertTriangle, ArrowLeft, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Badge } from "../../design/Badge.js";
import { GlassPanel } from "../../design/GlassPanel.js";
import { ScoreRing } from "../../design/ScoreRing.js";
import { CompareMatrixSkeleton } from "../../design/Skeleton.js";
import { useCompareCandidates } from "../../lib/queries.js";

export function ComparePage() {
  const { id: jobId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const ids = (searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const { data, isLoading, error } = useCompareCandidates(jobId, ids);

  if (isLoading) {
    return (
      <div className="pt-22 sm:pt-28 pb-20 px-3.5 sm:px-6 max-w-[1140px] mx-auto">
        <CompareMatrixSkeleton />
      </div>
    );
  }

  if (error || !data || data.candidates.length < 2) {
    return (
      <div className="pt-22 sm:pt-28 pb-20 px-4 sm:px-6 max-w-[1140px] mx-auto text-center space-y-2">
        <p className="text-[15px] text-[var(--ink-secondary)]">
          Select between 2 and 4 evaluated candidates to compare side by side.
        </p>
        <Link
          to={`/jobs/${jobId}`}
          className="text-[var(--accent)] text-[13.5px] hover:underline"
        >
          Return to candidate ranking
        </Link>
      </div>
    );
  }

  const { job, candidates } = data;
  const gridColsClass =
    candidates.length === 2
      ? "grid-cols-2"
      : candidates.length === 3
        ? "grid-cols-3"
        : "grid-cols-4";

  return (
    <div className="pt-22 sm:pt-28 pb-24 px-3.5 sm:px-6">
      <div className="mx-auto max-w-[1140px] space-y-5">
        {/* Header */}
        <div>
          <Link
            to={`/jobs/${job.id}`}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] mb-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to {job.title}</span>
          </Link>
          <h1 className="text-[23px] sm:text-[26px] font-semibold tracking-[-0.024em] text-[var(--ink-primary)]">
            Side-by-side candidate comparison
          </h1>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-[var(--ink-secondary)]">
              Comparing {candidates.length} applicants across {job.rubric.length} weighted criteria
            </p>
            <span className="md:hidden text-[11.5px] text-[var(--ink-tertiary)]">
              Swipe horizontally to compare columns →
            </span>
          </div>
        </div>

        {/* Sticky Liquid Glass Candidate Column Header */}
        <div className="overflow-x-auto pb-2">
          <div className={clsx(candidates.length === 2 ? "min-w-[560px]" : "min-w-[740px]", "space-y-4")}>
            <GlassPanel className="sticky top-[68px] sm:top-[74px] z-30 p-3.5 sm:p-4">
              <div className={clsx("grid gap-4", gridColsClass)}>
                {candidates.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-3 pr-2 border-r last:border-r-0 border-[var(--border-hairline)]"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/jobs/${job.id}/candidates/${c.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-[14.5px] text-[var(--ink-primary)] hover:text-[var(--accent)] truncate"
                      >
                        <span className="truncate">{c.name}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </Link>
                      <p className="text-[12px] text-[var(--ink-tertiary)] truncate">
                        {c.headline ?? c.fileName}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {c.cappedByMustHave && (
                          <Badge tone="low">Capped</Badge>
                        )}
                        <Badge tone="neutral">
                          {c.verifiedCitationCount} cited
                        </Badge>
                      </div>
                    </div>
                    <ScoreRing score={c.overallScore} size={44} />
                  </div>
                ))}
              </div>
            </GlassPanel>

            {/* Executive Summary Row */}
            <div className="surface-card rounded-2xl p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)] mb-3">
                Synthesis & Risk Profile
              </p>
              <div className={clsx("grid gap-4", gridColsClass)}>
                {candidates.map((c) => (
                  <div key={c.id} className="space-y-2 text-[12.5px]">
                    <p className="text-[var(--ink-secondary)] leading-[1.55]">
                      {c.evaluation?.summary ?? "—"}
                    </p>
                    {(c.evaluation?.redFlags.length ?? 0) > 0 && (
                      <div className="pt-1 space-y-1">
                        {c.evaluation!.redFlags.map((rf, idx) => (
                          <div
                            key={idx}
                            className="inline-flex items-center gap-1 text-[11.5px] text-[var(--band-low-fg)]"
                          >
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>{rf.title}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Per-Criterion Rows */}
            {job.rubric.map((crit) => {
              const scores = candidates.map(
                (c) =>
                  c.evaluation?.criteria.find((ec) => ec.criterionId === crit.id)
                    ?.score ?? 0
              );
              const maxScore = Math.max(...scores);

              return (
                <div key={crit.id} className="surface-card rounded-2xl p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-hairline)]">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[14px] font-semibold text-[var(--ink-primary)]">
                        {crit.label}
                      </h2>
                      <Badge
                        tone={crit.kind === "must_have" ? "accent" : "neutral"}
                      >
                        {crit.kind === "must_have" ? "Must-have" : "Nice-to-have"} · W
                        {crit.weight}
                      </Badge>
                    </div>
                  </div>

                  <div className={clsx("grid gap-4", gridColsClass)}>
                    {candidates.map((c) => {
                      const ce = c.evaluation?.criteria.find(
                        (ec) => ec.criterionId === crit.id
                      );
                      const isLeader =
                        ce !== undefined && ce.score === maxScore && maxScore >= 6;
                      const topQuote = ce?.citations.find((cit) => cit.verified);

                      return (
                        <div
                          key={c.id}
                          className={clsx(
                            "rounded-xl p-3.5 border space-y-2",
                            isLeader
                              ? "border-[var(--accent-border)] bg-[var(--accent-soft)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface-muted)]"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 tabular-nums">
                            <span className="text-[15px] font-semibold text-[var(--ink-primary)]">
                              {ce ? `${ce.score}/10` : "—"}
                            </span>
                            {ce && (
                              <Badge
                                tone={
                                  ce.verdict === "met"
                                    ? "high"
                                    : ce.verdict === "partial"
                                      ? "mid"
                                      : "low"
                                }
                              >
                                {ce.verdict}
                              </Badge>
                            )}
                          </div>

                          <p className="text-[12px] leading-[1.5] text-[var(--ink-secondary)]">
                            {ce?.reasoning ?? "Not evaluated"}
                          </p>

                          {topQuote && (
                            <div className="pt-1 border-t border-[var(--border-hairline)] text-[11.5px] text-[var(--ink-primary)]">
                              <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--band-high-fg)] font-medium mb-0.5">
                                <CheckCircle2 className="h-3 w-3" />
                                Cited L{topQuote.lineStart}
                              </span>
                              <p className="italic text-[var(--ink-secondary)] line-clamp-3">
                                “{topQuote.quote}”
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

