import {
  InterviewGuideLLMOutputSchema,
  type CriterionEvaluation,
  type InterviewQuestion,
  type VerifiedCitation,
} from "../shared/index.js";
import type mongoose from "mongoose";
import {
  buildInterviewGuidePrompt,
  INTERVIEW_GUIDE_SYSTEM_PROMPT,
} from "../ai/prompts.js";
import type { AIProvider } from "../ai/provider.js";
import { InterviewGuideModel } from "../models/InterviewGuide.js";

function findMatchingCitation(
  sourceQuote: string | undefined,
  verifiedCitations: VerifiedCitation[]
): VerifiedCitation | undefined {
  if (!sourceQuote) return undefined;
  const needle = sourceQuote.toLowerCase().trim();
  return verifiedCitations.find(
    (c) =>
      c.quote.toLowerCase().includes(needle) ||
      needle.includes(c.quote.toLowerCase())
  );
}

export async function generateCandidateInterviewGuide(opts: {
  orgId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  jobTitle: string;
  jobDescription: string;
  candidateName: string;
  criteria: CriterionEvaluation[];
  provider: AIProvider;
}): Promise<void> {
  const {
    orgId,
    jobId,
    candidateId,
    jobTitle,
    jobDescription,
    candidateName,
    criteria,
    provider,
  } = opts;

  const prompt = buildInterviewGuidePrompt({
    jobTitle,
    jobDescription,
    candidateName,
    criteria,
  });

  const rawGuide = await provider.generateJSON({
    system: INTERVIEW_GUIDE_SYSTEM_PROMPT,
    prompt,
    schema: InterviewGuideLLMOutputSchema,
    schemaName: "InterviewGuide",
  });

  const allVerifiedCitations = criteria.flatMap((c) =>
    c.citations.filter((cit) => cit.verified)
  );

  let qIdx = 1;
  const technical: InterviewQuestion[] = rawGuide.technical.map((q) => {
    const matchedCit = findMatchingCitation(q.sourceQuote, allVerifiedCitations);
    return {
      id: `q_tech_${qIdx++}`,
      category: "technical_deep_dive",
      question: q.question,
      targetClaimOrGap: q.targetClaimOrGap,
      relatedCriterionLabel: q.relatedCriterionLabel,
      sourceQuote: matchedCit?.quote ?? q.sourceQuote,
      lineStart: matchedCit?.lineStart,
      lineEnd: matchedCit?.lineEnd,
      whatToListenFor: q.whatToListenFor,
      strongAnswer: q.strongAnswer,
      weakAnswer: q.weakAnswer,
    };
  });

  const gapProbing: InterviewQuestion[] = rawGuide.gapProbing.map((q) => ({
    id: `q_gap_${qIdx++}`,
    category: "gap_probe",
    question: q.question,
    targetClaimOrGap: q.targetClaimOrGap,
    relatedCriterionLabel: q.relatedCriterionLabel,
    whatToListenFor: q.whatToListenFor,
    strongAnswer: q.strongAnswer,
    weakAnswer: q.weakAnswer,
  }));

  const behavioral: InterviewQuestion[] = rawGuide.behavioral.map((q) => ({
    id: `q_beh_${qIdx++}`,
    category: "behavioral",
    question: q.question,
    targetClaimOrGap: q.targetClaimOrGap,
    whatToListenFor: q.whatToListenFor,
    strongAnswer: q.strongAnswer,
    weakAnswer: q.weakAnswer,
  }));

  await InterviewGuideModel.findOneAndUpdate(
    { orgId, candidateId },
    {
      orgId,
      jobId,
      candidateId,
      focusSummary: rawGuide.focusSummary,
      recommendedDurationMinutes: rawGuide.recommendedDurationMinutes,
      technical,
      gapProbing,
      behavioral,
      model: provider.modelName,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

