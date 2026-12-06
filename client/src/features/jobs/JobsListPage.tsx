import { ArrowUpRight, Briefcase, Plus, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../design/Badge.js";
import { Button } from "../../design/Button.js";
import { ScoreRing } from "../../design/ScoreRing.js";
import { JobsListSkeleton } from "../../design/Skeleton.js";
import { useJobsList } from "../../lib/queries.js";

function formatRelativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function JobsListPage() {
  const { data: jobs, isLoading } = useJobsList();

  return (
    <div className="pt-22 sm:pt-28 pb-20 px-3.5 sm:px-6">
      <div className="mx-auto max-w-[1140px]">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.07em] text-[var(--ink-tertiary)]">
              Hiring Pipeline
            </p>
            <h1 className="mt-1 text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
              Open roles & rubrics
            </h1>
          </div>

          <Link to="/jobs/new" className="w-full sm:w-auto">
            <Button
              size="md"
              className="w-full sm:w-auto"
              leftIcon={<Plus className="h-4 w-4" />}
            >
              New role & rubric
            </Button>
          </Link>
        </div>

        {/* Loading State */}
        {isLoading && <JobsListSkeleton />}

        {/* Empty State */}
        {!isLoading && jobs && jobs.length === 0 && (
          <div className="surface-card rounded-2xl p-8 sm:p-12 text-center">
            <div className="mx-auto h-10 w-10 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--ink-secondary)]">
              <Briefcase className="h-5 w-5" strokeWidth={1.6} />
            </div>
            <h2 className="mt-4 text-[17px] font-semibold text-[var(--ink-primary)]">
              No active roles yet
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)] max-w-md mx-auto">
              Create your first job role, configure must-have and nice-to-have weights, and upload candidate resumes to generate cited evaluations.
            </p>
            <div className="mt-5">
              <Link to="/jobs/new">
                <Button leftIcon={<Plus className="h-4 w-4" />}>
                  Create first role
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Mobile Card List (<768px) */}
        {!isLoading && jobs && jobs.length > 0 && (
          <div className="md:hidden space-y-3">
            {jobs.map((job, idx) => (
              <div
                key={job.id}
                style={{ ["--stagger-delay" as string]: `${Math.min(idx * 45, 220)}ms` }}
                className="stagger-item surface-card rounded-2xl p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/jobs/${job.id}`}
                      className="font-semibold text-[15px] leading-[1.3] text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors block"
                    >
                      {job.title}
                    </Link>
                    <p className="mt-1 text-[12px] text-[var(--ink-tertiary)]">
                      {[job.department, job.location, job.employmentType]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <ScoreRing score={job.topScore} size={42} strokeWidth={3.2} />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 tabular-nums text-[12px]">
                  <Badge tone="accent">{job.mustHaveCount} must-have</Badge>
                  <Badge tone="neutral">{job.criteriaCount} criteria</Badge>
                  <Badge tone="neutral">
                    {job.evaluatedCount}/{job.candidateCount} scored
                  </Badge>
                  {job.processingCount > 0 && (
                    <Badge tone="mid">
                      <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                      {job.processingCount} active
                    </Badge>
                  )}
                </div>

                <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                  <span className="text-[11.5px] text-[var(--ink-tertiary)] tabular-nums">
                    Updated {formatRelativeDate(job.updatedAt)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Link to={`/jobs/${job.id}/edit`}>
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                      >
                        Rubric
                      </Button>
                    </Link>
                    <Link to={`/jobs/${job.id}`}>
                      <Button
                        size="sm"
                        variant="secondary"
                        rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                      >
                        Candidates
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Desktop Roles Data Table (>=768px) */}
        {!isLoading && jobs && jobs.length > 0 && (
          <div className="hidden md:block surface-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                    <th className="py-3 pl-5 pr-4">Role</th>
                    <th className="py-3 px-4">Rubric</th>
                    <th className="py-3 px-4">Applicants</th>
                    <th className="py-3 px-4">Top Match</th>
                    <th className="py-3 px-4">Updated</th>
                    <th className="py-3 pl-4 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] text-[13.5px]">
                  {jobs.map((job, idx) => (
                    <tr
                      key={job.id}
                      style={{ ["--stagger-delay" as string]: `${Math.min(idx * 40, 200)}ms` }}
                      className="stagger-item group hover:bg-[var(--bg-surface-muted)] transition-colors"
                    >
                      <td className="py-4 pl-5 pr-4">
                        <Link
                          to={`/jobs/${job.id}`}
                          className="font-semibold text-[14.5px] text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors"
                        >
                          {job.title}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-tertiary)]">
                          {job.department && <span>{job.department}</span>}
                          {job.department && <span>·</span>}
                          <span>{job.location}</span>
                          <span>·</span>
                          <span>{job.employmentType}</span>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <Badge tone="accent">{job.mustHaveCount} must-have</Badge>
                          <Badge tone="neutral">{job.criteriaCount} total</Badge>
                        </div>
                      </td>

                      <td className="py-4 px-4 tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[var(--ink-primary)]">
                            {job.candidateCount}
                          </span>
                          <span className="text-[12px] text-[var(--ink-tertiary)]">
                            ({job.evaluatedCount} scored)
                          </span>
                          {job.processingCount > 0 && (
                            <Badge tone="mid">
                              <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                              {job.processingCount} active
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <ScoreRing score={job.topScore} size={38} strokeWidth={3} />
                      </td>

                      <td className="py-4 px-4 text-[12.5px] text-[var(--ink-tertiary)] tabular-nums">
                        {formatRelativeDate(job.updatedAt)}
                      </td>

                      <td className="py-4 pl-4 pr-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link to={`/jobs/${job.id}/edit`}>
                            <Button
                              size="sm"
                              variant="ghost"
                              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                            >
                              Rubric
                            </Button>
                          </Link>
                          <Link to={`/jobs/${job.id}`}>
                            <Button
                              size="sm"
                              variant="secondary"
                              rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                            >
                              Candidates
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
