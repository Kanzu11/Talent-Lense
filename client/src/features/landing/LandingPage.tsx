import clsx from "clsx";
import { ArrowRight, CheckCircle2, FileText } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../../design/Badge.js";
import { Button } from "../../design/Button.js";
import { BrandLockup } from "../../design/Logo.js";
import { ScoreRing } from "../../design/ScoreRing.js";
import { useSession } from "../../lib/queries.js";

const SPECIMEN_LINES = [
  "Elena Rostova",
  "Senior Full-Stack Product Engineer — San Francisco, CA",
  "Summary",
  "Product-minded full-stack engineer with 7 years of experience shipping fast, reliable web applications.",
  "Experience",
  "Staff Full-Stack Engineer — Northbridge Financial (2023 - 2026)",
  "- Led the React and TypeScript rebuild of our customer portal, cutting onboarding drop-off by 44% across 180k monthly users.",
  "- Designed high-reliability billing and reporting services with strict permission checks and 99.98% uptime.",
  "- Cut page load times by 52% by redesigning search queries, background job queues, and database indexes.",
  "- Established end-to-end automated testing and staged rollouts, lowering production incidents by 70% year over year.",
  "Skills",
  "TypeScript, React, Node.js, Relational & Document Databases, Automated Testing, Cloud Infrastructure",
];

const SPECIMEN_CRITERIA = [
  {
    id: "c1",
    label: "React & TypeScript Web Apps",
    kind: "Must-have",
    weight: 9,
    score: 9.5,
    quote:
      "Led the React and TypeScript rebuild of our customer portal, cutting onboarding drop-off by 44% across 180k monthly users.",
    lineStart: 7,
    lineEnd: 7,
  },
  {
    id: "c2",
    label: "Backend Services & Reliability",
    kind: "Must-have",
    weight: 8,
    score: 9.5,
    quote:
      "Designed high-reliability billing and reporting services with strict permission checks and 99.98% uptime.",
    lineStart: 8,
    lineEnd: 8,
  },
  {
    id: "c3",
    label: "Automated Testing & Delivery",
    kind: "Nice-to-have",
    weight: 6,
    score: 9.0,
    quote:
      "Established end-to-end automated testing and staged rollouts, lowering production incidents by 70% year over year.",
    lineStart: 10,
    lineEnd: 10,
  },
];

export function LandingPage() {
  const { data: session } = useSession();
  const [activeCriterionId, setActiveCriterionId] = useState("c2");

  const activeCriterion =
    SPECIMEN_CRITERIA.find((c) => c.id === activeCriterionId) ?? SPECIMEN_CRITERIA[0]!;

  return (
    <div className="pt-22 sm:pt-28 pb-16 sm:pb-20 px-3.5 sm:px-6">
      <div className="mx-auto max-w-[1140px]">
        {/* Editorial Hero */}
        <section className="max-w-[740px]">
          <p className="text-[11.5px] sm:text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--ink-tertiary)] mb-2.5 sm:mb-3">
            Clear, Evidence-Based Hiring
          </p>
          <h1 className="text-[29px] sm:text-[46px] font-semibold leading-[1.1] sm:leading-[1.08] tracking-[-0.032em] text-[var(--ink-primary)]">
            Every candidate score backed by the exact line on their resume.
          </h1>
          <p className="mt-3.5 sm:mt-4 text-[15.5px] sm:text-[17px] leading-[1.58] text-[var(--ink-secondary)] max-w-[630px]">
            Set must-have and nice-to-have requirements for any role, upload PDF or Word resumes in bulk, and review ranked candidates with direct resume quotes and tailored interview guides.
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
                <Link to="/register" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Create workspace
                  </Button>
                </Link>
                <Link to="/login" className="w-full sm:w-auto">
                  <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                    Sign in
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
                    <Badge tone="high">3/3 Verified Quotes</Badge>
                  </div>
                  <p className="text-[12px] text-[var(--ink-tertiary)]">
                    Scored against Senior Full-Stack Product Engineer · Click any requirement to highlight the matching resume line
                  </p>
                </div>
              </div>
              <span className="font-mono-code text-[11.5px] text-[var(--ink-tertiary)]">
                elena-rostova-resume.pdf
              </span>
            </div>

            {/* Split Inspection Area */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
              {/* Left: Requirements Breakdown */}
              <div className="lg:col-span-5 p-4 sm:p-5 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)] mb-2">
                  Role Requirements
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
                        <span className="tabular-nums">Priority {c.weight}/10</span>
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

              {/* Right: Resume Lines with Live Citation Highlight */}
              <div className="lg:col-span-7 p-4 sm:p-5 bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-tertiary)]">
                    <FileText className="h-3.5 w-3.5" />
                    Resume Preview
                  </span>
                  <span className="font-mono-code text-[11.5px] text-[var(--accent)]">
                    Highlighting line {activeCriterion.lineStart}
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

        {/* 3-Step Workflow Overview */}
        <section className="mt-16 pt-10 border-t border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <p className="font-mono-code text-[12px] text-[var(--accent)] mb-2">
              01 / CLEAR REQUIREMENTS
            </p>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Score what matters most
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
              Separate non-negotiable must-haves from nice-to-have skills with clear priority weights. Candidates missing a required skill are automatically held below 50.
            </p>
          </div>

          <div>
            <p className="font-mono-code text-[12px] text-[var(--accent)] mb-2">
              02 / VERIFIED RESUME QUOTES
            </p>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              No guesswork or made-up claims
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
              Every requirement score links directly to the exact sentences in the candidate’s resume. Click any quote to jump straight to that line and verify it yourself.
            </p>
          </div>

          <div>
            <p className="font-mono-code text-[12px] text-[var(--accent)] mb-2">
              03 / INTERVIEW GUIDES
            </p>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Ready-to-use interview plans
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[var(--ink-secondary)]">
              Compare top candidates side by side and export clean PDF or Markdown interview guides with tailored questions, gap checks, and what to listen for.
            </p>
          </div>
        </section>

        {/* Minimal Brand Footer */}
        <footer className="mt-14 pt-6 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4 text-[13px] text-[var(--ink-tertiary)]">
          <BrandLockup size={20} className="text-[14px]" />
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-[var(--ink-primary)] transition-colors">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-[var(--ink-primary)] transition-colors">
              Create workspace
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
