import {
  computeOverallScore,
  EvaluationLLMOutputSchema,
  type Criterion,
  type CriterionEvaluation,
} from "@talentlens/shared";
import type mongoose from "mongoose";
import { buildEvaluationPrompt, EVALUATION_SYSTEM_PROMPT } from "../ai/prompts.js";
import type { AIProvider } from "../ai/provider.js";
import { CandidateModel } from "../models/Candidate.js";
import { EvaluationModel } from "../models/Evaluation.js";
import type { EvidenceChunk } from "./retrieve.js";
import { verifyCitations } from "./verify.js";

export async function evaluateCandidateWithEvidence(opts: {
  orgId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  jobTitle: string;
  jobDescription: string;
  rubric: Criterion[];
  allLines: string[];
  evidenceChunks: EvidenceChunk[];
  provider: AIProvider;
}): Promise<{
  criteria: CriterionEvaluation[];
  overallScore: number;
   candidateName: string;
}> {
  const {
    orgId,
    jobId,
    candidateId,
    jobTitle,
    jobDescription,
    rubric,
    allLines,
    evidenceChunks,
    provider,
  } = opts;

  const prompt = buildEvaluationPrompt({
    jobTitle,
    jobDescription,
    rubric,
    headerLines: allLines.slice(0, 12),
    evidenceChunks,
  });

  const llmOutput = await provider.generateJSON({
    system: EVALUATION_SYSTEM_PROMPT,
    prompt,
    schema: EvaluationLLMOutputSchema,
    schemaName: "EvaluateCandidate",
  });

  const llmByCritId = new Map(llmOutput.criteria.map((c) => [c.criterionId, c]));

  let verifiedCitationCount = 0;
  let totalCitationCount = 0;

  const criteriaEvaluations: CriterionEvaluation[] = rubric.map((crit) => {
    const raw = llmByCritId.get(crit.id);
    const verifiedCits = raw
      ? verifyCitations(raw.citations, evidenceChunks)
      : [];

    totalCitationCount += verifiedCits.length;
    verifiedCitationCount += verifiedCits.filter((c) => c.verified).length;

    return {
      criterionId: crit.id,
      label: crit.label,
      kind: crit.kind,
      weight: crit.weight,
      score: raw ? Math.max(0, Math.min(10, Math.round(raw.score * 10) / 10)) : 0,
      verdict: raw?.verdict ?? "missing",
      reasoning:
        raw?.reasoning ??
        `No supporting evidence found for ${crit.label} in retrieved CV sections.`,
      citations: verifiedCits,
    };
  });

  // Compute overall score strictly in code (never trusting an LLM-summed total)
  const scoreCalc = computeOverallScore(
    rubric,
    criteriaEvaluations.map((c) => ({
      criterionId: c.criterionId,
      score: c.score,
      verdict: c.verdict,
    }))
  );

  const redFlags = [...llmOutput.redFlags];
  for (const missingLabel of scoreCalc.missingMustHaves) {
    const alreadyPresent = redFlags.some((f) =>
      f.title.toLowerCase().includes(missingLabel.toLowerCase())
    );
    if (!alreadyPresent) {
      redFlags.unshift({
        severity: "high",
        title: `Missing must-have: ${missingLabel}`,
        detail: `Required must-have criterion "${missingLabel}" was marked missing, capping overall score at 49.`,
      });
    }
  }

  await EvaluationModel.findOneAndUpdate(
    { orgId, candidateId },
    {
      orgId,
      jobId,
      candidateId,
      overallScore: scoreCalc.overallScore,
      rawWeightedScore: scoreCalc.rawWeightedScore,
      cappedByMustHave: scoreCalc.cappedByMustHave,
      summary: llmOutput.summary,
      criteria: criteriaEvaluations,
      redFlags,
      missingMustHaves: scoreCalc.missingMustHaves,
      verifiedCitationCount,
      totalCitationCount,
      model: provider.modelName,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const existingCandidate = await CandidateModel.findOne({ _id: candidateId, orgId });
  const resolvedName =
    llmOutput.candidateName && llmOutput.candidateName.trim().length >= 2
      ? llmOutput.candidateName.trim()
      : (existingCandidate?.name ?? "Applicant");

  const metCount = criteriaEvaluations.filter((c) => c.verdict === "met").length;
  const partialCount = criteriaEvaluations.filter((c) => c.verdict === "partial").length;
  const missingCount = criteriaEvaluations.filter((c) => c.verdict === "missing").length;

  await CandidateModel.updateOne(
    { _id: candidateId, orgId },
    {
      $set: {
        name: resolvedName,
        email: llmOutput.candidateEmail ?? existingCandidate?.email ?? null,
        headline: llmOutput.candidateHeadline ?? existingCandidate?.headline ?? null,
        yearsExperience:
          llmOutput.yearsExperienceEstimate ?? existingCandidate?.yearsExperience ?? null,
        overallScore: scoreCalc.overallScore,
        cappedByMustHave: scoreCalc.cappedByMustHave,
        metCount,
        partialCount,
        missingCount,
        redFlagCount: redFlags.length,
        verifiedCitationCount,
        summary: llmOutput.summary,
      },
    }
  );

  return {
    criteria: criteriaEvaluations,
    overallScore: scoreCalc.overallScore,
    candidateName: resolvedName,
  };
}

