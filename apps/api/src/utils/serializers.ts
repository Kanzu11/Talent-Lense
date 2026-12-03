import type {
  CandidateDetail,
  CandidateListItem,
  EvaluationDetail,
  InterviewGuideDetail,
  JobDetail,
  JobSummary,
  ResumeSection,
} from "@talentlens/shared";
import type { CandidateDoc } from "../models/Candidate.js";
import type { EvaluationDoc } from "../models/Evaluation.js";
import type { InterviewGuideDoc } from "../models/InterviewGuide.js";
import type { JobDoc } from "../models/Job.js";
import type { ResumeChunkDoc } from "../models/ResumeChunk.js";

export interface JobCandidateStats {
  candidateCount: number;
  evaluatedCount: number;
  processingCount: number;
  topScore: number | null;
}

export function serializeJobSummary(
  job: JobDoc & { createdAt?: Date; updatedAt?: Date },
  stats: JobCandidateStats
): JobSummary {
  const mustHaveCount = job.rubric.filter((c) => c.kind === "must_have").length;
  return {
    id: String(job._id),
    title: job.title,
    department: job.department ?? "",
    location: job.location ?? "Remote",
    employmentType: job.employmentType ?? "Full-time",
    status: job.status,
    criteriaCount: job.rubric.length,
    mustHaveCount,
    candidateCount: stats.candidateCount,
    evaluatedCount: stats.evaluatedCount,
    processingCount: stats.processingCount,
    topScore: stats.topScore,
    createdAt: (job.createdAt ?? new Date()).toISOString(),
    updatedAt: (job.updatedAt ?? new Date()).toISOString(),
  };
}

export function serializeJobDetail(
  job: JobDoc & { createdAt?: Date; updatedAt?: Date },
  stats: JobCandidateStats
): JobDetail {
  return {
    ...serializeJobSummary(job, stats),
    description: job.description,
    rubric: job.rubric.map((c) => ({
      id: c.id,
      label: c.label,
      description: c.description ?? "",
      kind: c.kind,
      weight: c.weight,
    })),
  };
}

export function serializeCandidateListItem(
  c: CandidateDoc & { createdAt?: Date; updatedAt?: Date }
): CandidateListItem {
  return {
    id: String(c._id),
    jobId: String(c.jobId),
    name: c.name,
    email: c.email ?? null,
    headline: c.headline ?? null,
    yearsExperience: c.yearsExperience ?? null,
    fileName: c.fileName,
    fileType: c.fileType,
    status: c.status,
    error: c.error ?? null,
    overallScore: c.overallScore ?? null,
    cappedByMustHave: Boolean(c.cappedByMustHave),
    metCount: c.metCount ?? 0,
    partialCount: c.partialCount ?? 0,
    missingCount: c.missingCount ?? 0,
    redFlagCount: c.redFlagCount ?? 0,
    verifiedCitationCount: c.verifiedCitationCount ?? 0,
    summary: c.summary ?? null,
    createdAt: (c.createdAt ?? new Date()).toISOString(),
    updatedAt: (c.updatedAt ?? new Date()).toISOString(),
  };
}

export function serializeEvaluation(
  ev: (EvaluationDoc & { updatedAt?: Date; createdAt?: Date }) | null
): EvaluationDetail | null {
  if (!ev) return null;
  return {
    overallScore: ev.overallScore,
    rawWeightedScore: ev.rawWeightedScore,
    cappedByMustHave: Boolean(ev.cappedByMustHave),
    summary: ev.summary,
    criteria: ev.criteria.map((c) => ({
      criterionId: c.criterionId,
      label: c.label,
      kind: c.kind,
      weight: c.weight,
      score: c.score,
      verdict: c.verdict,
      reasoning: c.reasoning,
      citations: c.citations.map((cit) => ({
        chunkId: cit.chunkId,
        quote: cit.quote,
        verified: cit.verified,
        similarity: cit.similarity,
        section: cit.section as ResumeSection,
        lineStart: cit.lineStart,
        lineEnd: cit.lineEnd,
      })),
    })),
    redFlags: ev.redFlags.map((f) => ({
      severity: f.severity,
      title: f.title,
      detail: f.detail,
      lineStart: f.lineStart ?? undefined,
      lineEnd: f.lineEnd ?? undefined,
    })),
    missingMustHaves: [...ev.missingMustHaves],
    verifiedCitationCount: ev.verifiedCitationCount ?? 0,
    totalCitationCount: ev.totalCitationCount ?? 0,
    model: ev.model,
    evaluatedAt: (ev.updatedAt ?? ev.createdAt ?? new Date()).toISOString(),
  };
}

export function serializeGuide(
  g: (InterviewGuideDoc & { updatedAt?: Date; createdAt?: Date }) | null
): InterviewGuideDetail | null {
  if (!g) return null;
  const mapQ = (q: InterviewGuideDoc["technical"][number]) => ({
    id: q.id,
    category: q.category,
    question: q.question,
    targetClaimOrGap: q.targetClaimOrGap,
    relatedCriterionLabel: q.relatedCriterionLabel ?? undefined,
    sourceQuote: q.sourceQuote ?? undefined,
    lineStart: q.lineStart ?? undefined,
    lineEnd: q.lineEnd ?? undefined,
    whatToListenFor: q.whatToListenFor,
    strongAnswer: q.strongAnswer,
    weakAnswer: q.weakAnswer,
  });

  return {
    focusSummary: g.focusSummary,
    recommendedDurationMinutes: g.recommendedDurationMinutes,
    technical: g.technical.map(mapQ),
    gapProbing: g.gapProbing.map(mapQ),
    behavioral: g.behavioral.map(mapQ),
    model: g.model,
    generatedAt: (g.updatedAt ?? g.createdAt ?? new Date()).toISOString(),
  };
}

export function serializeCandidateDetail(
  candidate: CandidateDoc & { createdAt?: Date; updatedAt?: Date },
  chunks: ResumeChunkDoc[],
  ev: (EvaluationDoc & { updatedAt?: Date; createdAt?: Date }) | null,
  guide: (InterviewGuideDoc & { updatedAt?: Date; createdAt?: Date }) | null
): CandidateDetail {
  return {
    ...serializeCandidateListItem(candidate),
    lines: [...candidate.lines],
    chunks: chunks.map((ch) => ({
      chunkKey: ch.chunkKey,
      section: ch.section as ResumeSection,
      lineStart: ch.lineStart,
      lineEnd: ch.lineEnd,
      text: ch.text,
    })),
    evaluation: serializeEvaluation(ev),
    guide: serializeGuide(guide),
  };
}

