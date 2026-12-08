import clsx from "clsx";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Columns3,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "../../design/Badge.js";
import { Button } from "../../design/Button.js";
import { Dropzone } from "../../design/Dropzone.js";
import { GlassPanel } from "../../design/GlassPanel.js";
import { ScoreRing } from "../../design/ScoreRing.js";
import { SegmentedControl } from "../../design/SegmentedControl.js";
import {
  JobRankingSkeleton,
  PipelineProgressIndicator,
} from "../../design/Skeleton.js";
import { useToast } from "../../design/Toast.js";
import {
  useJobCandidates,
  useJobDetail,
  useUploadCandidates,
} from "../../lib/queries.js";

type BandFilter = "all" | "strong" | "partial" | "low";

export function JobRankingPage() {
  const { id = "" } = useParams();
  const { data: job, isLoading: loadingJob } = useJobDetail(id);
  const { data: candidates = [], isLoading: loadingCandidates } = useJobCandidates(id);
  const uploadMutation = useUploadCandidates(id);
  const { notify } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [bandFilter, setBandFilter] = useState<BandFilter>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  async function handleFilesSelected(files: File[]) {
    try {
      const added = await uploadMutation.mutateAsync(files);
      notify(
        `Uploaded ${added.length} resume${added.length === 1 ? "" : "s"} for review.`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Upload failed", "error");
    }
  }

  function toggleSelect(cid: string) {
    setSelectedIds((prev) => {
      if (prev.includes(cid)) return prev.filter((x) => x !== cid);
      if (prev.length >= 4) {
        notify("Compare up to 4 candidates side by side.", "default");
        return prev;
      }
      return [...prev, cid];
    });
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (q) {
        const hay = `${c.name} ${c.headline ?? ""} ${c.summary ?? ""} ${c.fileName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (bandFilter === "strong") return (c.overallScore ?? -1) >= 75;
      if (bandFilter === "partial")
        return (c.overallScore ?? -1) >= 50 && (c.overallScore ?? -1) < 75;
      if (bandFilter === "low")
        return c.overallScore !== null && c.overallScore < 50;
      return true;
    });
  }, [candidates, search, bandFilter]);

  const counts = useMemo(
    () => ({
      all: candidates.length,
      strong: candidates.filter((c) => (c.overallScore ?? -1) >= 75).length,
      partial: candidates.filter(
        (c) => (c.overallScore ?? -1) >= 50 && (c.overallScore ?? -1) < 75
      ).length,
      low: candidates.filter((c) => c.overallScore !== null && c.overallScore < 50)
        .length,
    }),
    [candidates]
  );

  if (loadingJob) {
    return (
      <div className="pt-22 sm:pt-28 pb-20 px-3.5 sm:px-6 max-w-[1140px] mx-auto">
        <JobRankingSkeleton />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="pt-22 sm:pt-28 pb-20 px-4 sm:px-6 max-w-[1140px] mx-auto text-center">
        <p className="text-[15px] text-[var(--ink-secondary)]">Role not found.</p>
        <Link to="/jobs" className="text-[var(--accent)] text-[13.5px] hover:underline">
          Return to roles
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-22 sm:pt-28 pb-28 px-3.5 sm:px-6">
      <div className="mx-auto max-w-[1140px] space-y-5">
        {/* Role Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] mb-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All roles</span>
            </Link>
            <h1 className="text-[23px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)] leading-[1.18]">
              {job.title}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[var(--ink-secondary)]">
              {job.department && <span>{job.department}</span>}
              {job.department && <span>·</span>}
              <span>{job.location}</span>
              <span>·</span>
              <span>{job.employmentType}</span>
              <span>·</span>
              <span className="tabular-nums">
                {job.mustHaveCount} must-haves / {job.criteriaCount} criteria
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Link to={`/jobs/${job.id}/edit`} className="w-full sm:w-auto">
              <Button
                variant="secondary"
                size="md"
                className="w-full sm:w-auto"
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              >
                Edit requirements
              </Button>
            </Link>
          </div>
        </div>

        {/* Multi-CV Upload Dropzone */}
        <Dropzone
          onFilesSelected={handleFilesSelected}
          uploading={uploadMutation.isPending}
        />

        {/* Floating Liquid Glass Filter & Search Toolbar */}
        <GlassPanel className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <SegmentedControl<BandFilter>
            size="sm"
            value={bandFilter}
            onChange={setBandFilter}
            options={[
              { value: "all", label: "All", count: counts.all },
              { value: "strong", label: "Strong ≥75", count: counts.strong },
              { value: "partial", label: "Partial 50–74", count: counts.partial },
              { value: "low", label: "Capped / <50", count: counts.low },
            ]}
          />

          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-[var(--ink-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Search name, skill, or file..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 sm:h-8.5 pl-8.5 pr-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[16px] sm:text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        </GlassPanel>

        {/* Ranked Candidate List (Mobile Cards + Desktop Table) */}
        <div className="surface-card rounded-2xl overflow-hidden">
          {loadingCandidates ? (
            <div className="p-4 sm:p-6 space-y-3">
              {[1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="skeleton-shimmer h-16 rounded-xl"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 sm:p-12 text-center">
              <p className="text-[14.5px] font-medium text-[var(--ink-primary)]">
                {candidates.length === 0
                  ? "No resumes uploaded for this role yet"
                  : "No candidates match the current filter"}
              </p>
              <p className="mt-1 text-[13px] text-[var(--ink-tertiary)]">
                {candidates.length === 0
                  ? "Upload one or more PDF or Word resumes above to automatically score and rank candidates."
                  : "Try clearing your search query or switching score bands."}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Candidate Cards (<768px) */}
              <div className="md:hidden divide-y divide-[var(--border-hairline)]">
                {filtered.map((c, index) => {
                  const isSelected = selectedIds.includes(c.id);
                  const isProcessing = c.status !== "done" && c.status !== "failed";

                  return (
                    <div
                      key={c.id}
                      style={{ ["--stagger-delay" as string]: `${Math.min(index * 40, 200)}ms` }}
                      className={clsx(
                        "stagger-item p-4 space-y-3 transition-colors",
                        isSelected && "bg-[var(--accent-soft)]"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <label className="pt-0.5 pr-1 flex items-center justify-center cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={c.status !== "done"}
                              checked={isSelected}
                              onChange={() => toggleSelect(c.id)}
                              aria-label={`Select ${c.name} for comparison`}
                              className="h-4.5 w-4.5 rounded accent-[var(--accent)] cursor-pointer disabled:opacity-30"
                            />
                          </label>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {c.overallScore !== null && (
                                <span className="font-mono-code text-[11.5px] text-[var(--ink-tertiary)] tabular-nums">
                                  #{index + 1}
                                </span>
                              )}
                              <Link
                                to={`/jobs/${job.id}/candidates/${c.id}`}
                                className="font-semibold text-[14.5px] text-[var(--ink-primary)] hover:text-[var(--accent)] truncate"
                              >
                                {c.name}
                              </Link>
                              <span className="font-mono-code uppercase text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[var(--ink-tertiary)]">
                                {c.fileType}
                              </span>
                            </div>
                            <p className="text-[12px] text-[var(--ink-secondary)] truncate mt-0.5">
                              {c.headline ?? c.fileName}
                              {c.yearsExperience !== null ? ` · ${c.yearsExperience} yrs` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <ScoreRing score={c.overallScore} size={40} />
                          {c.cappedByMustHave && (
                            <Badge tone="low" className="text-[10px]">
                              Capped
                            </Badge>
                          )}
                        </div>
                      </div>

                      {isProcessing ? (
                        <PipelineProgressIndicator status={c.status} />
                      ) : c.status === "failed" ? (
                        <Badge tone="low">{c.error ?? "Evaluation failed"}</Badge>
                      ) : (
                        <>
                          {c.summary && (
                            <p className="text-[12.5px] leading-[1.45] text-[var(--ink-secondary)] line-clamp-2">
                              {c.summary}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                              <Badge tone="high">{c.metCount} met</Badge>
                              {c.partialCount > 0 && (
                                <Badge tone="mid">{c.partialCount} partial</Badge>
                              )}
                              {c.missingCount > 0 && (
                                <Badge tone="low">{c.missingCount} missing</Badge>
                              )}
                              <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--ink-secondary)] ml-1">
                                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--band-high-fg)]" />
                                {c.verifiedCitationCount}
                              </span>
                              {c.redFlagCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--band-low-fg)] font-medium">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  {c.redFlagCount}
                                </span>
                              )}
                            </div>

                            <Link to={`/jobs/${job.id}/candidates/${c.id}`}>
                              <Button
                                size="sm"
                                variant="secondary"
                                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                              >
                                Review
                              </Button>
                            </Link>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Ranked Table (>=768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                      <th className="py-3 pl-4 pr-2 w-10">
                        <span className="sr-only">Select</span>
                      </th>
                      <th className="py-3 px-2 w-12">Rank</th>
                      <th className="py-3 px-3">Score</th>
                      <th className="py-3 px-4">Candidate</th>
                      <th className="py-3 px-4">Requirements</th>
                      <th className="py-3 px-4">Quotes & Flags</th>
                      <th className="py-3 pl-4 pr-5 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] text-[13.5px]">
                    {filtered.map((c, index) => {
                      const isSelected = selectedIds.includes(c.id);
                      const isProcessing = c.status !== "done" && c.status !== "failed";

                      return (
                        <tr
                          key={c.id}
                          style={{ ["--stagger-delay" as string]: `${Math.min(index * 35, 200)}ms` }}
                          className={clsx(
                            "stagger-item group transition-colors",
                            isSelected
                              ? "bg-[var(--accent-soft)]"
                              : "hover:bg-[var(--bg-surface-muted)]"
                          )}
                        >
                          <td className="py-3.5 pl-4 pr-2">
                            <input
                              type="checkbox"
                              disabled={c.status !== "done"}
                              checked={isSelected}
                              onChange={() => toggleSelect(c.id)}
                              aria-label={`Select ${c.name} for comparison`}
                              className="h-4 w-4 rounded accent-[var(--accent)] cursor-pointer disabled:opacity-30"
                            />
                          </td>

                          <td className="py-3.5 px-2 font-mono-code text-[12px] text-[var(--ink-tertiary)] tabular-nums">
                            {c.overallScore !== null ? `#${index + 1}` : "—"}
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2">
                              <ScoreRing score={c.overallScore} size={40} />
                              {c.cappedByMustHave && (
                                <Badge tone="low" className="text-[10.5px]">
                                  Capped
                                </Badge>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 max-w-[330px]">
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/jobs/${job.id}/candidates/${c.id}`}
                                className="font-semibold text-[14px] text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors truncate"
                              >
                                {c.name}
                              </Link>
                              <span className="font-mono-code uppercase text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] text-[var(--ink-tertiary)]">
                                {c.fileType}
                              </span>
                            </div>
                            <p className="text-[12px] text-[var(--ink-secondary)] truncate">
                              {c.headline ?? c.fileName}
                              {c.yearsExperience !== null ? ` · ${c.yearsExperience} yrs` : ""}
                            </p>
                            {c.summary && (
                              <p className="mt-1 text-[12px] text-[var(--ink-tertiary)] line-clamp-1">
                                {c.summary}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            {isProcessing ? (
                              <PipelineProgressIndicator status={c.status} compact />
                            ) : c.status === "failed" ? (
                              <Badge tone="low">{c.error ?? "Evaluation failed"}</Badge>
                            ) : (
                              <div className="flex items-center gap-1.5 tabular-nums">
                                <Badge tone="high">{c.metCount} met</Badge>
                                {c.partialCount > 0 && (
                                  <Badge tone="mid">{c.partialCount} partial</Badge>
                                )}
                                {c.missingCount > 0 && (
                                  <Badge tone="low">{c.missingCount} missing</Badge>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 tabular-nums">
                            {c.status === "done" ? (
                              <div className="flex items-center gap-3 text-[12px]">
                                <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--band-high-fg)]" />
                                  {c.verifiedCitationCount} quote{c.verifiedCitationCount === 1 ? "" : "s"}
                                </span>
                                {c.redFlagCount > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[var(--band-low-fg)] font-medium">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    {c.redFlagCount} flag{c.redFlagCount > 1 ? "s" : ""}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[12px] text-[var(--ink-tertiary)]">—</span>
                            )}
                          </td>

                          <td className="py-3.5 pl-4 pr-5 text-right">
                            <Link to={`/jobs/${job.id}/candidates/${c.id}`}>
                              <Button
                                size="sm"
                                variant="ghost"
                                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                              >
                                Review
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Floating Liquid Glass Comparison Bar (when 2–4 candidates selected) */}
      {selectedIds.length >= 2 && (
        <div className="fixed bottom-3.5 sm:bottom-5 inset-x-3 sm:inset-x-0 z-40 sm:px-4 flex justify-center pointer-events-none">
          <GlassPanel className="glass-sheet-enter pointer-events-auto w-full sm:w-auto rounded-full! px-3.5 sm:px-4 py-2 flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
            <span className="text-[12.5px] sm:text-[13px] font-medium text-[var(--ink-primary)] tabular-nums pl-1 truncate">
              {selectedIds.length} selected
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[12px] text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] px-1.5 py-1 cursor-pointer"
              >
                Clear
              </button>
              <Button
                size="sm"
                className="rounded-full!"
                leftIcon={<Columns3 className="h-3.5 w-3.5" />}
                onClick={() =>
                  navigate(`/jobs/${job.id}/compare?ids=${selectedIds.join(",")}`)
                }
              >
                Compare
              </Button>
            </div>
          </GlassPanel>
        </div>
      )}
    </div>
  );
}
