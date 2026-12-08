import type { InterviewQuestion, Verdict } from "../../shared/index.js";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileDown,
  FileText,
  Quote,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge, type BadgeTone } from "../../design/Badge.js";
import { Button } from "../../design/Button.js";
import { ScoreRing } from "../../design/ScoreRing.js";
import { SegmentedControl } from "../../design/SegmentedControl.js";
import {
  CandidateDetailSkeleton,
  PipelineProgressIndicator,
} from "../../design/Skeleton.js";
import { useToast } from "../../design/Toast.js";
import { downloadExportFile } from "../../lib/api.js";
import {
  useCandidateDetail,
  useDeleteCandidate,
  useJobDetail,
  useReevaluateCandidate,
} from "../../lib/queries.js";

type DetailTab = "evaluation" | "guide";

function verdictTone(v: Verdict): BadgeTone {
  if (v === "met") return "high";
  if (v === "partial") return "mid";
  if (v === "missing") return "low";
  return "neutral";
}

function QuestionCard({
  index,
  q,
  onJumpToLine,
}: {
  index: number;
  q: InterviewQuestion;
  onJumpToLine: (start: number, end: number) => void;
}) {
  return (
    <div className="surface-card rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="font-mono-code text-[11.5px] text-[var(--accent)] font-medium">
          Q{index + 1} · {q.targetClaimOrGap}
        </span>
        {q.relatedCriterionLabel && (
          <Badge tone="neutral">{q.relatedCriterionLabel}</Badge>
        )}
      </div>

      <p className="text-[15px] font-semibold leading-[1.45] text-[var(--ink-primary)]">
        {q.question}
      </p>

      {q.sourceQuote && (
        <div className="rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="text-[var(--ink-secondary)] italic">
            “{q.sourceQuote}”
          </span>
          {q.lineStart && (
            <button
              type="button"
              onClick={() => onJumpToLine(q.lineStart!, q.lineEnd ?? q.lineStart!)}
              className="font-mono-code text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer shrink-0"
            >
              Inspect L{q.lineStart}
              {q.lineEnd && q.lineEnd !== q.lineStart ? `–${q.lineEnd}` : ""}
            </button>
          )}
        </div>
      )}

      <div className="pt-1 text-[12.5px] text-[var(--ink-secondary)]">
        <span className="font-semibold text-[var(--ink-primary)]">
          What to listen for:{" "}
        </span>
        {q.whatToListenFor}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        <div className="rounded-lg p-3 bg-[var(--band-high-bg)] border border-[var(--band-high-border)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--band-high-fg)] mb-1">
            Strong answer signal
          </p>
          <p className="text-[12.5px] leading-[1.5] text-[var(--ink-primary)]">
            {q.strongAnswer}
          </p>
        </div>

        <div className="rounded-lg p-3 bg-[var(--band-low-bg)] border border-[var(--band-low-border)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--band-low-fg)] mb-1">
            Weak answer / red flag
          </p>
          <p className="text-[12.5px] leading-[1.5] text-[var(--ink-primary)]">
            {q.weakAnswer}
          </p>
        </div>
      </div>
    </div>
  );
}

export function CandidateDetailPage() {
  const { id: jobId = "", cid = "" } = useParams();
  const { data: job } = useJobDetail(jobId);
  const { data: candidate, isLoading } = useCandidateDetail(cid);
  const reevaluate = useReevaluateCandidate();
  const deleteCandidate = useDeleteCandidate(jobId);
  const navigate = useNavigate();
  const { notify } = useToast();

  const [tab, setTab] = useState<DetailTab>("evaluation");
  const [mobileEvalPane, setMobileEvalPane] = useState<"rubric" | "transcript">("rubric");
  const [activeRange, setActiveRange] = useState<{
    start: number;
    end: number;
    pulseKey: number;
  } | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingMd, setExportingMd] = useState(false);

  const transcriptContainerRef = useRef<HTMLDivElement | null>(null);

  const allCitedLineSet = useMemo(() => {
    const set = new Set<number>();
    if (!candidate?.evaluation) return set;
    for (const c of candidate.evaluation.criteria) {
      for (const cit of c.citations) {
        if (!cit.verified) continue;
        for (let l = cit.lineStart; l <= cit.lineEnd; l++) {
          set.add(l);
        }
      }
    }
    return set;
  }, [candidate?.evaluation]);

  const sectionByStartLine = useMemo(() => {
    const map = new Map<number, string>();
    if (!candidate?.chunks) return map;
    let prevSec = "";
    for (const ch of candidate.chunks) {
      if (ch.section !== prevSec) {
        map.set(ch.lineStart, ch.section);
        prevSec = ch.section;
      }
    }
    return map;
  }, [candidate?.chunks]);

  function focusLines(start: number, end: number) {
    setTab("evaluation");
    setMobileEvalPane("transcript");
    setActiveRange({ start, end, pulseKey: Date.now() });
    requestAnimationFrame(() => {
      setTimeout(() => {
        const lineEl = document.getElementById(`cv-line-${start}`);
        const container = transcriptContainerRef.current;
        if (lineEl && container && container.clientHeight > 0) {
          const offsetTop = lineEl.offsetTop - container.offsetTop - 90;
          container.scrollTo({ top: Math.max(0, offsetTop), behavior: "smooth" });
        } else {
          lineEl?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 40);
    });
  }

  async function handleExport(kind: "pdf" | "md") {
    if (!candidate) return;
    const slug = candidate.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    try {
      if (kind === "pdf") setExportingPdf(true);
      else setExportingMd(true);

      await downloadExportFile(
        `/candidates/${candidate.id}/guide.${kind}`,
        `interview-guide-${slug}.${kind}`
      );
      notify(
        `Exported ${kind.toUpperCase()} interview guide for ${candidate.name}.`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Export failed", "error");
    } finally {
      setExportingPdf(false);
      setExportingMd(false);
    }
  }

  if (isLoading) {
    return (
      <div className="pt-22 sm:pt-28 pb-20 px-3.5 sm:px-6 max-w-[1140px] mx-auto">
        <CandidateDetailSkeleton />
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="pt-22 sm:pt-28 pb-20 px-4 sm:px-6 max-w-[1140px] mx-auto text-center">
        <p className="text-[15px] text-[var(--ink-secondary)]">Candidate not found.</p>
        <Link
          to={`/jobs/${jobId}`}
          className="text-[var(--accent)] text-[13.5px] hover:underline"
        >
          Back to role ranking
        </Link>
      </div>
    );
  }

  const ev = candidate.evaluation;
  const guide = candidate.guide;
  const isProcessing = candidate.status !== "done" && candidate.status !== "failed";

  return (
    <div className="pt-22 sm:pt-28 pb-24 px-3.5 sm:px-6">
      <div className="mx-auto max-w-[1140px] space-y-5 sm:space-y-6">
        {/* Candidate Header */}
        <div className="surface-card rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
              <ScoreRing score={candidate.overallScore} size={54} strokeWidth={4} />
              <div className="min-w-0">
                <Link
                  to={`/jobs/${jobId}`}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] mb-1"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{job?.title ?? "Back to ranking"}</span>
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[21px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
                    {candidate.name}
                  </h1>
                  {ev?.cappedByMustHave && (
                    <Badge tone="low">Capped at 49 · Missing Must-Have</Badge>
                  )}
                  {isProcessing && (
                    <Badge tone="accent">
                      <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                      Processing ({candidate.status})
                    </Badge>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] sm:text-[13px] text-[var(--ink-secondary)]">
                  {candidate.headline && <span>{candidate.headline}</span>}
                  {candidate.yearsExperience !== null && (
                    <>
                      <span>·</span>
                      <span>{candidate.yearsExperience} yrs experience</span>
                    </>
                  )}
                  {candidate.email && (
                    <>
                      <span>·</span>
                      <span className="break-all">{candidate.email}</span>
                    </>
                  )}
                  <span>·</span>
                  <span className="font-mono-code text-[11.5px] text-[var(--ink-tertiary)] break-all">
                    {candidate.fileName}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <Button
                size="sm"
                variant="ghost"
                loading={reevaluate.isPending}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={async () => {
                  await reevaluate.mutateAsync(candidate.id);
                  notify("Candidate queued for fresh RAG evaluation.", "default");
                }}
              >
                Re-evaluate
              </Button>

              <Button
                size="sm"
                variant="ghost"
                loading={deleteCandidate.isPending}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={async () => {
                  if (!window.confirm(`Remove ${candidate.name} from this role?`)) {
                    return;
                  }
                  try {
                    await deleteCandidate.mutateAsync(candidate.id);
                    notify(`Removed ${candidate.name}.`, "default");
                    navigate(`/jobs/${jobId}`);
                  } catch (err) {
                    notify(
                      err instanceof Error
                        ? err.message
                        : "Could not remove candidate",
                      "error"
                    );
                  }
                }}
              >
                Remove
              </Button>

              {guide && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={exportingMd}
                    leftIcon={<FileDown className="h-3.5 w-3.5" />}
                    onClick={() => handleExport("md")}
                  >
                    Markdown
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    loading={exportingPdf}
                    leftIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={() => handleExport("pdf")}
                  >
                    Export PDF guide
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Sub-navigation Tabs */}
          <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl<DetailTab>
              value={tab}
              onChange={setTab}
              options={[
                {
                  value: "evaluation",
                  label: "Evaluation & CV Citations",
                  count: ev?.verifiedCitationCount,
                },
                {
                  value: "guide",
                  label: "Interview Prep Guide",
                  count: guide
                    ? guide.technical.length +
                      guide.gapProbing.length +
                      guide.behavioral.length
                    : undefined,
                },
              ]}
            />

            {ev && (
              <span className="text-[12px] text-[var(--ink-tertiary)] tabular-nums">
                Raw weighted score: {ev.rawWeightedScore}/100 · Model: {ev.model}
              </span>
            )}
          </div>
        </div>

        {/* Live Pipeline Banner while evaluating */}
        {isProcessing && (
          <div className="surface-card rounded-2xl p-4 sm:p-5">
            <PipelineProgressIndicator status={candidate.status} />
          </div>
        )}

        {/* TAB 1: Split-View Evaluation & Interactive CV Transcript */}
        {tab === "evaluation" && (
          <>
            {/* Mobile Sub-Pane Switcher (<1024px) */}
            <div className="lg:hidden sticky top-[66px] z-20 flex justify-center pointer-events-none">
              <div className="liquid-glass rounded-full p-1 pointer-events-auto">
                <SegmentedControl<"rubric" | "transcript">
                  size="sm"
                  value={mobileEvalPane}
                  onChange={setMobileEvalPane}
                  options={[
                    { value: "rubric", label: "Rubric Breakdown" },
                    {
                      value: "transcript",
                      label: "CV Transcript",
                      count: candidate.lines.length,
                    },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Summary, Red Flags, Criteria Breakdown */}
              <div
                className={clsx(
                  "lg:col-span-6 space-y-4",
                  mobileEvalPane === "rubric" ? "block" : "hidden lg:block"
                )}
              >
              {ev ? (
                <>
                  {/* Executive Summary */}
                  <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                      Evaluation Synthesis
                    </p>
                    <p className="text-[14px] leading-[1.6] text-[var(--ink-primary)]">
                      {ev.summary}
                    </p>
                    {ev.cappedByMustHave && (
                      <div className="mt-2 rounded-lg p-3 bg-[var(--band-low-bg)] border border-[var(--band-low-border)] text-[12.5px] text-[var(--band-low-fg)]">
                        Raw weighted score ({ev.rawWeightedScore}/100) was capped at{" "}
                        <strong>49</strong> because required Must-Have{" "}
                        <strong>{ev.missingMustHaves.join(", ")}</strong> had no verifiable evidence on the CV.
                      </div>
                    )}
                  </div>

                  {/* Red Flags */}
                  {ev.redFlags.length > 0 && (
                    <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-2.5 border-[var(--band-low-border)]!">
                      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--band-low-fg)]">
                        <AlertTriangle className="h-4 w-4" />
                        <span>Risks & Missing Requirements ({ev.redFlags.length})</span>
                      </div>
                      <div className="space-y-2">
                        {ev.redFlags.map((flag, i) => (
                          <div
                            key={i}
                            className="rounded-lg p-3 bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-medium text-[var(--ink-primary)]">
                                {flag.title}
                              </span>
                              <Badge
                                tone={
                                  flag.severity === "high"
                                    ? "low"
                                    : flag.severity === "medium"
                                      ? "mid"
                                      : "neutral"
                                }
                              >
                                {flag.severity}
                              </Badge>
                            </div>
                            <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
                              {flag.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Per-Criterion Cards */}
                  <div className="space-y-3">
                    {ev.criteria.map((crit) => (
                      <div
                        key={crit.criterionId}
                        className="surface-card rounded-2xl p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-[14.5px] font-semibold text-[var(--ink-primary)]">
                                {crit.label}
                              </h3>
                              <Badge tone={verdictTone(crit.verdict)}>
                                {crit.verdict}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-[11.5px] text-[var(--ink-tertiary)] tabular-nums">
                              {crit.kind === "must_have" ? "Must-have" : "Nice-to-have"} · Weight{" "}
                              {crit.weight}
                            </p>
                          </div>

                          <div className="text-right tabular-nums shrink-0">
                            <span className="text-[16px] font-semibold text-[var(--ink-primary)]">
                              {crit.score}
                            </span>
                            <span className="text-[12px] text-[var(--ink-tertiary)]">
                              /10
                            </span>
                          </div>
                        </div>

                        <p className="text-[13px] leading-[1.55] text-[var(--ink-secondary)]">
                          {crit.reasoning}
                        </p>

                        {/* Verifiable Citations */}
                        {crit.citations.length > 0 ? (
                          <div className="space-y-2 pt-1">
                            {crit.citations.map((cit, cIdx) => {
                              const isHighlighted =
                                activeRange?.start === cit.lineStart &&
                                activeRange?.end === cit.lineEnd;
                              return (
                                <button
                                  key={cIdx}
                                  type="button"
                                  onClick={() => focusLines(cit.lineStart, cit.lineEnd)}
                                  className={clsx(
                                    "w-full text-left rounded-xl p-3 border transition-all cursor-pointer",
                                    isHighlighted
                                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                      : "border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] hover:border-[var(--accent-border)]"
                                  )}
                                >
                                  <div className="flex items-start gap-2">
                                    <Quote className="h-3.5 w-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                                    <span className="text-[12.5px] leading-[1.5] text-[var(--ink-primary)]">
                                      “{cit.quote}”
                                    </span>
                                  </div>
                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <span className="inline-flex items-center gap-1 font-medium text-[var(--band-high-fg)]">
                                      {cit.verified ? (
                                        <>
                                          <CheckCircle2 className="h-3 w-3" />
                                          Verified quote ({Math.round(cit.similarity * 100)}% match)
                                        </>
                                      ) : (
                                        <span className="text-[var(--band-mid-fg)]">
                                          Unverified paraphrase
                                        </span>
                                      )}
                                    </span>
                                    <span className="font-mono-code text-[var(--accent)]">
                                      {cit.section} · L{cit.lineStart}
                                      {cit.lineEnd !== cit.lineStart
                                        ? `–L${cit.lineEnd}`
                                        : ""}{" "}
                                      →
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[12px] italic text-[var(--ink-tertiary)]">
                            No supporting lines cited from CV.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="surface-card rounded-2xl p-8 text-center">
                  <p className="text-[14px] text-[var(--ink-secondary)]">
                    {candidate.status === "failed"
                      ? candidate.error ?? "Evaluation failed."
                      : "RAG evaluation is currently running on this resume..."}
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: Sticky Line-Numbered CV Transcript */}
            <div
              className={clsx(
                "lg:col-span-6 lg:sticky lg:top-[82px]",
                mobileEvalPane === "transcript" ? "block" : "hidden lg:block"
              )}
            >
              <div className="surface-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--ink-secondary)]" />
                    <span className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                      Extracted CV Transcript ({candidate.lines.length} lines)
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {activeRange ? (
                      <button
                        type="button"
                        onClick={() => setActiveRange(null)}
                        className="font-mono-code text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        Focused L{activeRange.start}
                        {activeRange.end !== activeRange.start
                          ? `–${activeRange.end}`
                          : ""}{" "}
                        · Clear
                      </button>
                    ) : (
                      <span className="hidden sm:inline text-[11.5px] text-[var(--ink-tertiary)]">
                        Click any quote to jump to exact line
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setMobileEvalPane("rubric")}
                      className="lg:hidden text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      ← Back to rubric
                    </button>
                  </div>
                </div>

                <div
                  ref={transcriptContainerRef}
                  className="max-h-[calc(100vh-180px)] overflow-y-auto py-3 font-mono-code text-[12px] leading-[1.68]"
                >
                  {candidate.lines.map((line, i) => {
                    const lineNum = i + 1;
                    const inActive =
                      activeRange !== null &&
                      lineNum >= activeRange.start &&
                      lineNum <= activeRange.end;
                    const inAnyCited = allCitedLineSet.has(lineNum);
                    const sectionStart = sectionByStartLine.get(lineNum);

                    return (
                      <div key={lineNum}>
                        {sectionStart && (
                          <div className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-[0.08em] text-[var(--ink-tertiary)] select-none">
                            — {sectionStart} —
                          </div>
                        )}
                        <div
                          id={`cv-line-${lineNum}`}
                          key={inActive ? `${lineNum}-${activeRange?.pulseKey}` : lineNum}
                          className={clsx(
                            "px-3.5 py-0.5 flex gap-3 transition-colors",
                            inActive
                              ? "cv-line-active text-[var(--ink-primary)] font-medium"
                              : inAnyCited
                                ? "cv-line-cited text-[var(--ink-primary)]"
                                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-muted)]"
                          )}
                        >
                          <span className="w-7 shrink-0 select-none text-right text-[var(--ink-tertiary)] tabular-nums">
                            {lineNum}
                          </span>
                          <span className="whitespace-pre-wrap break-words">{line}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          </>
        )}

        {/* TAB 2: Tailored Interview Prep Guide */}
        {tab === "guide" && (
          <div className="space-y-6">
            {guide ? (
              <>
                <div className="surface-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                        Structured Interview Plan
                      </span>
                      <Badge tone="accent">
                        {guide.recommendedDurationMinutes} minutes
                      </Badge>
                    </div>
                    <p className="text-[14.5px] leading-[1.55] text-[var(--ink-primary)]">
                      {guide.focusSummary}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={exportingMd}
                      leftIcon={<FileDown className="h-3.5 w-3.5" />}
                      onClick={() => handleExport("md")}
                    >
                      Download .md
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      loading={exportingPdf}
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => handleExport("pdf")}
                    >
                      Download .pdf
                    </Button>
                  </div>
                </div>

                {/* Section 1: Technical Deep-Dives */}
                <section className="space-y-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[var(--ink-primary)]">
                      1. Technical deep-dives targeting resume claims
                    </h2>
                    <p className="text-[12.5px] text-[var(--ink-tertiary)]">
                      Designed to verify personal architectural ownership behind specific CV statements.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {guide.technical.map((q, idx) => (
                      <QuestionCard
                        key={q.id}
                        index={idx}
                        q={q}
                        onJumpToLine={focusLines}
                      />
                    ))}
                  </div>
                </section>

                {/* Section 2: Gap Probes */}
                <section className="space-y-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[var(--ink-primary)]">
                      2. Gap & boundary-probing questions
                    </h2>
                    <p className="text-[12.5px] text-[var(--ink-tertiary)]">
                      Targeted at missing, partial, or unsubstantiated rubric requirements.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {guide.gapProbing.map((q, idx) => (
                      <QuestionCard
                        key={q.id}
                        index={idx}
                        q={q}
                        onJumpToLine={focusLines}
                      />
                    ))}
                  </div>
                </section>

                {/* Section 3: Behavioral */}
                <section className="space-y-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[var(--ink-primary)]">
                      3. Behavioral & engineering judgment
                    </h2>
                    <p className="text-[12.5px] text-[var(--ink-tertiary)]">
                      Calibrates decision trade-offs, incident accountability, and stakeholder alignment.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {guide.behavioral.map((q, idx) => (
                      <QuestionCard
                        key={q.id}
                        index={idx}
                        q={q}
                        onJumpToLine={focusLines}
                      />
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <div className="surface-card rounded-2xl p-10 text-center">
                <p className="text-[14px] text-[var(--ink-secondary)]">
                  Interview guide will appear automatically as soon as evaluation completes.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

