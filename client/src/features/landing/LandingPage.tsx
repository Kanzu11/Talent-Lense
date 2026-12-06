import clsx from "clsx";
import { ArrowRight, CheckCircle2, FileText } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "../../design/Badge.js";
import { Button } from "../../design/Button.js";
import { ScoreRing } from "../../design/ScoreRing.js";
import { useToast } from "../../design/Toast.js";
import { useDemoLogin, useSession } from "../../lib/queries.js";

const SPECIMEN_LINES = [
  "Elena Rostova",
  "Senior Full-Stack & Applied AI Engineer — San Francisco, CA",
  "Summary",
  "Full-stack product engineer with 7 years of experience building strict TypeScript, React, and Node.js platforms.",
  "Experience",
  "Staff Full-Stack Engineer — ClauseGrid AI (2023 - 2026)",
  "- Architected a multi-tenant React 19 and strict TypeScript workspace with TanStack Query, cutting review time by 44%.",
  "- Built the Node.js and Express ingestion API with httpOnly JWT auth, strict orgId tenant scoping, and async queue.",
  "- Implemented section-aware PDF chunking, 768-dim vector embeddings, and MongoDB Atlas Vector Search ($vectorSearch).",
  "- Added Vitest + Supertest integration suites and XML delimiter prompt-injection defenses, reducing bad citations to 0.4%.",
  "Skills",
  "TypeScript, React, TanStack Query, Node.js, Express, MongoDB Atlas Vector Search, Gemini API, Docker, AWS ECS",
];

const SPECIMEN_CRITERIA = [
  {
    id: "c1",
    label: "TypeScript & React Architecture",
    kind: "Must-have",
    weight: 9,
    score: 9.5,
    quote:
      "Architected a multi-tenant React 19 and strict TypeScript workspace with TanStack Query, cutting review time by 44%.",
    lineStart: 7,
    lineEnd: 7,
  },
  {
    id: "c2",
    label: "RAG Pipelines & MongoDB Vector Search",
    kind: "Must-have",
    weight: 8,
    score: 9.5,
    quote:
      "Implemented section-aware PDF chunking, 768-dim vector embeddings, and MongoDB Atlas Vector Search ($vectorSearch).",
    lineStart: 9,
    lineEnd: 9,
  },
  {
    id: "c3",
    label: "Automated Testing & LLM Guardrails",
    kind: "Nice-to-have",
    weight: 6,
    score: 9.0,
    quote:
      "Added Vitest + Supertest integration suites and XML delimiter prompt-injection defenses, reducing bad citations to 0.4%.",
    lineStart: 10,
    lineEnd: 10,
  },
];

export function LandingPage() {
  const { data: session } = useSession();
  const demoLogin = useDemoLogin();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [activeCriterionId, setActiveCriterionId] = useState("c2");

  const activeCriterion =
    SPECIMEN_CRITERIA.find((c) => c.id === activeCriterionId) ?? SPECIMEN_CRITERIA[0]!;

  async function handleOpenDemo() {
    try {
      await demoLogin.mutateAsync();
      navigate("/jobs");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not open demo workspace",
        "error"
      );
      navigate("/login");
    }
  }

  return (
    <div className="pt-22 sm:pt-28 pb-20 sm:pb-24 px-3.5 sm:px-6">
      <div className="mx-auto max-w-[1140px]">
        {/* Editorial Hero — clean, grounded, zero marketing fluff */}
        <section className="max-w-[740px]">
          <p className="text-[11.5px] sm:text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--ink-tertiary)] mb-2.5 sm:mb-3">
            Evidence-Bound Recruiting Intelligence
          </p>
          <h1 className="text-[29px] sm:text-[46px] font-semibold leading-[1.1] sm:leading-[1.08] tracking-[-0.032em] text-[var(--ink-primary)]">
            Every candidate score backed by the exact line on their CV.
          </h1>
          <p className="mt-3.5 sm:mt-4 text-[15.5px] sm:text-[17px] leading-[1.58] text-[var(--ink-secondary)] max-w-[630px]">
            Define weighted must-have and nice-to-have criteria, bulk-upload PDF or DOCX resumes, and inspect line-verified citations retrieved via MongoDB Atlas Vector Search—complete with tailored interview guides.
          </p>

          <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
            {session ? (
              <Link to="/jobs" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Open {session.organization.name}
                </Button>
              </Link>
            ) : (
              <>
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  loading={demoLogin.isPending}
                  onClick={handleOpenDemo}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Explore seeded workspace
                </Button>
                <Link to="/register" className="w-full sm:w-auto">
                  <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                    Create agency workspace
                  </Button>
                </Link>
              </>
            )}
          </div>
        </section>

        {/* Interactive Split-Pane Specimen inside a Liquid Glass Bezel */}
        <section className="mt-12 liquid-glass rounded-[22px] p-2 sm:p-3">
          <div className="surface-card rounded-[16px] overflow-hidden">
            {/* Specimen Top Bar */}
            <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-surface-muted)]">
              <div className="flex items-center gap-3">
                <ScoreRing score={91} size={40} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-[var(--ink-primary)]">
                      Elena Rostova
                    </span>
                    <Badge tone="high">3/3 Verified Claims</Badge>
                  </div>
                  <p className="text-[12px] text-[var(--ink-tertiary)]">
                    Evaluated against Senior Full-Stack & Applied AI Engineer · Click any criterion to inspect cited CV lines
                  </p>
                </div>
              </div>
              <span className="font-mono-code text-[11.5px] text-[var(--ink-tertiary)]">
                elena-rostova-staff-fullstack.pdf
              </span>
            </div>

            {/* Split Inspection Area */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
              {/* Left: Rubric Breakdown */}
              <div className="lg:col-span-5 p-4 sm:p-5 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)] mb-2">
                  Rubric Evaluation
                </p>
                {SPECIMEN_CRITERIA.map((c) => {
                  const selected = c.id === activeCriterion.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveCriterionId(c.id)}
                      className={clsx(
                        "w-full text-left rounded-xl p-3.5 border transition-all duration-150 cursor-pointer",
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-medium text-[var(--ink-primary)]">
                          {c.label}
                        </span>
                        <span className="tabular-nums text-[13px] font-semibold text-[var(--band-high-fg)]">
                          {c.score}/10
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11.5px] text-[var(--ink-tertiary)]">
                        <span>{c.kind}</span>
                        <span>·</span>
                        <span className="tabular-nums">Weight {c.weight}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--accent)] font-medium">
                          <CheckCircle2 className="h-3 w-3" />
                          Line {c.lineStart}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right: Extracted CV Lines with Live Citation Highlight */}
              <div className="lg:col-span-7 p-4 sm:p-5 bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                    <FileText className="h-3.5 w-3.5" />
                    Extracted Resume Transcript
                  </span>
                  <span className="font-mono-code text-[11.5px] text-[var(--accent)]">
                    Highlighting L{activeCriterion.lineStart}
                  </span>
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] py-2 font-mono-code text-[12px] leading-[1.65] overflow-x-auto">
                  {SPECIMEN_LINES.map((line, i) => {
                    const lineNum = i + 1;
                    const isCited =
                      lineNum >= activeCriterion.lineStart &&
                      lineNum <= activeCriterion.lineEnd;
                    return (
                      <div
                        key={lineNum}
                        className={clsx(
                          "px-3 py-0.5 flex gap-3 transition-colors",
                          isCited ? "cv-line-active text-[var(--ink-primary)] font-medium" : "text-[var(--ink-secondary)]"
                        )}
                      >
                        <span className="w-6 shrink-0 select-none text-right text-[var(--ink-tertiary)] tabular-nums">
                          {lineNum}
                        </span>
                        <span>{line}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Pipeline Specification */}
        <section className="mt-16 pt-10 border-t border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <p className="font-mono-code text-[12px] text-[var(--accent)] mb-2">
              01 / RUBRIC & WEIGHTS
            </p>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Explicit scoring mechanics
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
              Separate non-negotiable must-haves from nice-to-have skills with weights from 1–10. Overall scores are computed deterministically in code, capping candidates missing any must-have at 49.
            </p>
          </div>

          <div>
            <p className="font-mono-code text-[12px] text-[var(--accent)] mb-2">
              02 / RAG & QUOTE VERIFICATION
            </p>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Zero black-box hallucinations
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
              CVs are segmented by section, embedded into MongoDB Atlas Vector Search, and retrieved per requirement. Every LLM quote is verified against normalized token overlap before being marked verified.
            </p>
          </div>

          <div>
            <p className="font-mono-code text-[12px] text-[var(--accent)] mb-2">
              03 / INTERVIEW CALIBRATION
            </p>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Claim-targeted interview guides
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
              Compare top finalists side by side and export structured PDF or Markdown interview briefs with deep-dive questions tied to specific resume claims, gap probes, and strong vs. weak answer rubrics.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

