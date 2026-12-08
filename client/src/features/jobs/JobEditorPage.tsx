import type { Criterion, CriterionKind } from "../../shared/index.js";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "../../design/Badge.js";
import { Button } from "../../design/Button.js";
import { SegmentedControl } from "../../design/SegmentedControl.js";
import { useToast } from "../../design/Toast.js";
import {
  useArchiveJob,
  useCreateJob,
  useJobDetail,
  useReevaluateAllForJob,
  useSuggestRubric,
  useUpdateJob,
} from "../../lib/queries.js";

function makeCriterion(idx: number): Criterion {
  return {
    id: `crit_${Date.now()}_${idx}`,
    label: "",
    description: "",
    kind: "must_have",
    weight: 8,
  };
}

const DEFAULT_NEW_RUBRIC: Criterion[] = [
  {
    id: "crit_initial_1",
    label: "Primary Technical Stack",
    description: "Production experience with the core languages and frameworks required by this role.",
    kind: "must_have",
    weight: 9,
  },
  {
    id: "crit_initial_2",
    label: "Backend / Data Architecture",
    description: "Designing reliable APIs, schemas, or analytical data pipelines in production.",
    kind: "must_have",
    weight: 8,
  },
  {
    id: "crit_initial_3",
    label: "Cloud Deployment & Automated Testing",
    description: "Containerized CI/CD delivery, observability, and integration test coverage.",
    kind: "nice_to_have",
    weight: 5,
  },
];

export function JobEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const { data: existingJob, isLoading: loadingExisting } = useJobDetail(id);

  const createJob = useCreateJob();
  const updateJob = useUpdateJob(id ?? "");
  const archiveJob = useArchiveJob();
  const reevaluateAll = useReevaluateAllForJob(id ?? "");
  const suggestRubric = useSuggestRubric();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("Remote");
  const [employmentType, setEmploymentType] = useState<
    "Full-time" | "Contract" | "Part-time" | "Advisory"
  >("Full-time");
  const [description, setDescription] = useState("");
  const [rubric, setRubric] = useState<Criterion[]>(DEFAULT_NEW_RUBRIC);
  const [reEvalAfterSave, setReEvalAfterSave] = useState(true);

  useEffect(() => {
    if (existingJob) {
      setTitle(existingJob.title);
      setDepartment(existingJob.department);
      setLocation(existingJob.location);
      setEmploymentType(
        (existingJob.employmentType as "Full-time" | "Contract" | "Part-time" | "Advisory") ??
          "Full-time"
      );
      setDescription(existingJob.description);
      setRubric(existingJob.rubric);
    }
  }, [existingJob]);

  const totalWeight = rubric.reduce((sum, c) => sum + c.weight, 0);

  function updateCriterion(index: number, patch: Partial<Criterion>) {
    setRubric((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function moveCriterion(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= rubric.length) return;
    setRubric((prev) => {
      const copy = [...prev];
      const temp = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = temp;
      return copy;
    });
  }

  function removeCriterion(index: number) {
    if (rubric.length <= 1) {
      notify("A rubric must contain at least one criterion.", "error");
      return;
    }
    setRubric((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleDraftRubric() {
    if (title.trim().length < 2 || description.trim().length < 40) {
      notify(
        "Enter a job title and at least 40 characters of job description first.",
        "error"
      );
      return;
    }
    try {
      const suggested = await suggestRubric.mutateAsync({
        title: title.trim(),
        description: description.trim(),
      });
      setRubric(suggested);
      notify(`Drafted ${suggested.length} criteria from description. Review weights before saving.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not draft rubric", "error");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanedRubric = rubric.map((c) => ({
      ...c,
      label: c.label.trim(),
      description: (c.description ?? "").trim(),
    }));

    if (cleanedRubric.some((c) => c.label.length < 2)) {
      notify("Every rubric criterion needs a clear label.", "error");
      return;
    }

    try {
      if (isEditing && id) {
        const saved = await updateJob.mutateAsync({
          title,
          department,
          location,
          employmentType,
          description,
          rubric: cleanedRubric,
        });
        if (reEvalAfterSave && existingJob && existingJob.candidateCount > 0) {
          await reevaluateAll.mutateAsync();
          notify("Rubric updated and existing candidates queued for re-evaluation.", "success");
        } else {
          notify("Role & rubric updated.", "success");
        }
        navigate(`/jobs/${saved.id}`);
      } else {
        const created = await createJob.mutateAsync({
          title,
          department,
          location,
          employmentType,
          description,
          rubric: cleanedRubric,
        });
        notify("Role created. Upload resumes to start screening.", "success");
        navigate(`/jobs/${created.id}`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save role", "error");
    }
  }

  if (isEditing && loadingExisting) {
    return (
      <div className="pt-22 sm:pt-28 pb-20 px-3.5 sm:px-6 max-w-[1140px] mx-auto">
        <div className="skeleton-shimmer h-64 rounded-2xl" />
      </div>
    );
  }

  const inputStyle =
    "w-full h-10 sm:h-9.5 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[16px] sm:text-[13.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--accent)]";

  return (
    <div className="pt-22 sm:pt-28 pb-24 px-3.5 sm:px-6">
      <form onSubmit={handleSubmit} className="mx-auto max-w-[1140px]">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <Link
              to={isEditing && id ? `/jobs/${id}` : "/jobs"}
              className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] mb-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{isEditing ? "Back to candidate ranking" : "Back to roles"}</span>
            </Link>
            <h1 className="text-[23px] sm:text-[26px] font-semibold tracking-[-0.024em] text-[var(--ink-primary)]">
              {isEditing ? "Edit role & scoring rubric" : "Create role & scoring rubric"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {isEditing && existingJob && existingJob.candidateCount > 0 && (
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--ink-secondary)] mr-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reEvalAfterSave}
                  onChange={(e) => setReEvalAfterSave(e.target.checked)}
                  className="rounded accent-[var(--accent)]"
                />
                <span>Re-evaluate {existingJob.candidateCount} CVs on save</span>
              </label>
            )}

            {isEditing && id && (
              <Button
                type="button"
                size="md"
                variant="danger"
                loading={archiveJob.isPending}
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Archive this role? It will be hidden from active roles."
                    )
                  ) {
                    return;
                  }
                  try {
                    await archiveJob.mutateAsync(id);
                    notify("Role archived.", "default");
                    navigate("/jobs");
                  } catch (err) {
                    notify(
                      err instanceof Error ? err.message : "Could not archive role",
                      "error"
                    );
                  }
                }}
              >
                Archive role
              </Button>
            )}

            <Button
              type="submit"
              size="md"
              loading={createJob.isPending || updateJob.isPending}
            >
              {isEditing ? "Save changes" : "Create role"}
            </Button>
          </div>
        </div>

        {/* Two-Column Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Job Description */}
          <div className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                Role specification
              </h2>
              <Badge tone="neutral">Step 1</Badge>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                Job title
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Senior Full-Stack & Applied AI Engineer"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputStyle}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                  Department
                </label>
                <input
                  type="text"
                  placeholder="Engineering"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                  Location
                </label>
                <input
                  type="text"
                  placeholder="Remote"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                  Type
                </label>
                <select
                  value={employmentType}
                  onChange={(e) =>
                    setEmploymentType(
                      e.target.value as "Full-time" | "Contract" | "Part-time" | "Advisory"
                    )
                  }
                  className={inputStyle}
                >
                  <option value="Full-time">Full-time</option>
                  <option value="Contract">Contract</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Advisory">Advisory</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[12px] font-medium text-[var(--ink-secondary)]">
                  Job description
                </label>
                <button
                  type="button"
                  onClick={handleDraftRubric}
                  disabled={suggestRubric.isPending}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>
                    {suggestRubric.isPending
                      ? "Drafting..."
                      : "Draft rubric from description"}
                  </span>
                </button>
              </div>
              <textarea
                rows={14}
                required
                placeholder="Paste responsibilities, technical stack, domain context, and expectations..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[13px] leading-[1.55] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--accent)] resize-y"
              />
            </div>
          </div>

          {/* Right Column: Weighted Scoring Rubric */}
          <div className="lg:col-span-7 surface-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                  Weighted evaluation rubric
                </h2>
                <p className="text-[12px] text-[var(--ink-tertiary)]">
                  Missing any Must-have criterion automatically caps a candidate’s overall score at 49.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() =>
                  setRubric((prev) => [...prev, makeCriterion(prev.length + 1)])
                }
              >
                Add criterion
              </Button>
            </div>

            {/* Weight Share Preview Bar */}
            <div className="rounded-xl p-3 bg-[var(--bg-surface-muted)] border border-[var(--border-hairline)]">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-secondary)] mb-1.5 tabular-nums">
                <span>
                  {rubric.filter((c) => c.kind === "must_have").length} must-have ·{" "}
                  {rubric.filter((c) => c.kind === "nice_to_have").length} nice-to-have
                </span>
                <span>Total weight points: {totalWeight}</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden flex bg-[var(--border-hairline)] gap-0.5">
                {rubric.map((c) => {
                  const pct = totalWeight > 0 ? (c.weight / totalWeight) * 100 : 0;
                  return (
                    <div
                      key={c.id}
                      title={`${c.label || "Criterion"}: ${Math.round(pct)}%`}
                      style={{ width: `${pct}%` }}
                      className={
                        c.kind === "must_have"
                          ? "bg-[var(--accent)] transition-all"
                          : "bg-[var(--ink-tertiary)] opacity-55 transition-all"
                      }
                    />
                  );
                })}
              </div>
            </div>

            {/* Criteria List */}
            <div className="space-y-3">
              {rubric.map((crit, index) => {
                const sharePct =
                  totalWeight > 0 ? Math.round((crit.weight / totalWeight) * 100) : 0;

                return (
                  <div
                    key={crit.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-muted)] p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-code text-[11.5px] text-[var(--ink-tertiary)] w-5">
                          #{index + 1}
                        </span>
                        <SegmentedControl<CriterionKind>
                          size="sm"
                          value={crit.kind}
                          onChange={(kind) => updateCriterion(index, { kind })}
                          options={[
                            { value: "must_have", label: "Must-have" },
                            { value: "nice_to_have", label: "Nice-to-have" },
                          ]}
                        />
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveCriterion(index, -1)}
                          disabled={index === 0}
                          aria-label="Move criterion up"
                          className="p-1 rounded text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCriterion(index, 1)}
                          disabled={index === rubric.length - 1}
                          aria-label="Move criterion down"
                          className="p-1 rounded text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCriterion(index)}
                          aria-label="Remove criterion"
                          className="p-1 rounded text-[var(--ink-tertiary)] hover:text-[var(--band-low-fg)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-8">
                        <input
                          type="text"
                          required
                          placeholder="Requirement name (e.g. MongoDB Atlas Vector Search)"
                          value={crit.label}
                          onChange={(e) =>
                            updateCriterion(index, { label: e.target.value })
                          }
                          className={inputStyle}
                        />
                      </div>

                      <div className="sm:col-span-4 flex items-center gap-2.5">
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={crit.weight}
                          onChange={(e) =>
                            updateCriterion(index, { weight: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--accent)] cursor-pointer"
                        />
                        <span className="tabular-nums text-[12px] font-semibold text-[var(--ink-primary)] whitespace-nowrap w-16 text-right">
                          W:{crit.weight} ({sharePct}%)
                        </span>
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="What verifiable resume evidence looks like (optional)"
                      value={crit.description ?? ""}
                      onChange={(e) =>
                        updateCriterion(index, { description: e.target.value })
                      }
                      className="w-full h-8.5 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--ink-secondary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

