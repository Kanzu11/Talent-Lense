import { z } from "zod";

// ============================================================================
// Authentication & Organization Schemas
// ============================================================================

export const UserRoleSchema = z.enum(["superadmin", "admin", "member"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const SAFE_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const SafeEmailSchema = z
  .string()
  .trim()
  .max(254, "Email is too long")
  .email("Enter a valid work email")
  .regex(SAFE_EMAIL_REGEX, "Enter a standard email address")
  .toLowerCase();

export const RegisterInputSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
  email: SafeEmailSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(100),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

export const JoinOrgInputSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
  email: SafeEmailSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  inviteCode: z.string().trim().min(6, "Invite code is required").max(64),
});
export type JoinOrgInput = z.infer<typeof JoinOrgInputSchema>;

export const LoginInputSchema = z.object({
  email: SafeEmailSchema,
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password cannot exceed 128 characters"),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const VerifyEmailInputSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});
export type VerifyEmailInput = z.infer<typeof VerifyEmailInputSchema>;

export const ForgotPasswordInputSchema = z.object({
  email: SafeEmailSchema,
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;

export const ResetPasswordInputSchema = z.object({
  email: SafeEmailSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit reset code"),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;

export const SendInviteEmailInputSchema = z.object({
  email: SafeEmailSchema,
});
export type SendInviteEmailInput = z.infer<typeof SendInviteEmailInputSchema>;

export const UserSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  emailVerified: z.boolean(),
  orgId: z.string(),
  createdAt: z.string(),
});
export type UserSummary = z.infer<typeof UserSummarySchema>;

export const OrgSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  inviteCode: z.string(),
  memberCount: z.number(),
  createdAt: z.string(),
});
export type OrgSummary = z.infer<typeof OrgSummarySchema>;

export const SystemStatusSchema = z.object({
  aiProvider: z.enum(["gemini", "openai", "mock"]),
  aiModel: z.string(),
  vectorSearchMode: z.enum(["atlas", "cosine_fallback"]),
  databaseMode: z.enum(["atlas", "memory"]),
  emailConfigured: z.boolean(),
});
export type SystemStatus = z.infer<typeof SystemStatusSchema>;

export const AuthSessionSchema = z.object({
  user: UserSummarySchema,
  organization: OrgSummarySchema,
  system: SystemStatusSchema,
});
export type AuthSession = z.infer<typeof AuthSessionSchema>;

// ============================================================================
// Job & Scoring Rubric Schemas
// ============================================================================

export const CriterionKindSchema = z.enum(["must_have", "nice_to_have"]);
export type CriterionKind = z.infer<typeof CriterionKindSchema>;

export const CriterionSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(2, "Requirement label is too short").max(120),
  description: z.string().trim().max(400).optional().default(""),
  kind: CriterionKindSchema,
  weight: z.number().int().min(1).max(10),
});
export type Criterion = z.infer<typeof CriterionSchema>;

export const RubricSchema = z
  .array(CriterionSchema)
  .min(1, "Add at least one scoring criterion")
  .max(20, "Maximum 20 criteria per rubric");
export type Rubric = z.infer<typeof RubricSchema>;

export const JobStatusSchema = z.enum(["open", "paused", "archived"]);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const CreateJobInputSchema = z.object({
  title: z.string().trim().min(3, "Job title must be at least 3 characters").max(140),
  department: z.string().trim().max(80).optional().default(""),
  location: z.string().trim().max(80).optional().default("Remote"),
  employmentType: z
    .enum(["Full-time", "Contract", "Part-time", "Advisory"])
    .optional()
    .default("Full-time"),
  description: z
    .string()
    .trim()
    .min(40, "Paste a complete job description (at least 40 characters)")
    .max(20000),
  rubric: RubricSchema,
});
export type CreateJobInput = z.infer<typeof CreateJobInputSchema>;

export const UpdateJobInputSchema = CreateJobInputSchema.partial().extend({
  status: JobStatusSchema.optional(),
});
export type UpdateJobInput = z.infer<typeof UpdateJobInputSchema>;

export const SuggestRubricInputSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().min(40).max(20000),
});
export type SuggestRubricInput = z.infer<typeof SuggestRubricInputSchema>;

export const JobSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  employmentType: z.string(),
  status: JobStatusSchema,
  criteriaCount: z.number(),
  mustHaveCount: z.number(),
  candidateCount: z.number(),
  evaluatedCount: z.number(),
  processingCount: z.number(),
  topScore: z.number().nullable(),
  updatedAt: z.string(),
  createdAt: z.string(),
});
export type JobSummary = z.infer<typeof JobSummarySchema>;

export const JobDetailSchema = JobSummarySchema.extend({
  description: z.string(),
  rubric: RubricSchema,
});
export type JobDetail = z.infer<typeof JobDetailSchema>;

// ============================================================================
// Resume Parsing, RAG Citations & Evaluation Schemas
// ============================================================================

export const ResumeSectionSchema = z.enum([
  "summary",
  "experience",
  "projects",
  "skills",
  "education",
  "certifications",
  "general",
]);
export type ResumeSection = z.infer<typeof ResumeSectionSchema>;

export const CandidateStatusSchema = z.enum([
  "queued",
  "parsing",
  "embedding",
  "evaluating",
  "generating_guide",
  "done",
  "failed",
]);
export type CandidateStatus = z.infer<typeof CandidateStatusSchema>;

export const VerdictSchema = z.enum(["met", "partial", "missing", "unclear"]);
export type Verdict = z.infer<typeof VerdictSchema>;

export const CitationInputSchema = z.object({
  chunkId: z.string(),
  quote: z.string().min(4),
});
export type CitationInput = z.infer<typeof CitationInputSchema>;

export const VerifiedCitationSchema = z.object({
  chunkId: z.string(),
  quote: z.string(),
  verified: z.boolean(),
  similarity: z.number().min(0).max(1),
  section: ResumeSectionSchema,
  lineStart: z.number().int().min(1),
  lineEnd: z.number().int().min(1),
});
export type VerifiedCitation = z.infer<typeof VerifiedCitationSchema>;

export const CriterionLLMResultSchema = z.object({
  criterionId: z.string(),
  score: z.number().min(0).max(10),
  verdict: VerdictSchema,
  reasoning: z.string(),
  citations: z.array(CitationInputSchema),
});
export type CriterionLLMResult = z.infer<typeof CriterionLLMResultSchema>;

export const RedFlagSchema = z.object({
  severity: z.enum(["high", "medium", "low"]),
  title: z.string(),
  detail: z.string(),
  lineStart: z.number().int().optional(),
  lineEnd: z.number().int().optional(),
});
export type RedFlag = z.infer<typeof RedFlagSchema>;

export const EvaluationLLMOutputSchema = z.object({
  candidateName: z.string().optional(),
  candidateEmail: z.string().optional(),
  candidateHeadline: z.string().optional(),
  yearsExperienceEstimate: z.number().min(0).max(50).optional(),
  summary: z.string(),
  criteria: z.array(CriterionLLMResultSchema),
  redFlags: z.array(RedFlagSchema),
});
export type EvaluationLLMOutput = z.infer<typeof EvaluationLLMOutputSchema>;

export const CriterionEvaluationSchema = z.object({
  criterionId: z.string(),
  label: z.string(),
  kind: CriterionKindSchema,
  weight: z.number(),
  score: z.number().min(0).max(10),
  verdict: VerdictSchema,
  reasoning: z.string(),
  citations: z.array(VerifiedCitationSchema),
});
export type CriterionEvaluation = z.infer<typeof CriterionEvaluationSchema>;

export const EvaluationDetailSchema = z.object({
  overallScore: z.number().min(0).max(100),
  rawWeightedScore: z.number().min(0).max(100),
  cappedByMustHave: z.boolean(),
  summary: z.string(),
  criteria: z.array(CriterionEvaluationSchema),
  redFlags: z.array(RedFlagSchema),
  missingMustHaves: z.array(z.string()),
  verifiedCitationCount: z.number(),
  totalCitationCount: z.number(),
  model: z.string(),
  evaluatedAt: z.string(),
});
export type EvaluationDetail = z.infer<typeof EvaluationDetailSchema>;

// ============================================================================
// Tailored Interview Guide Schemas
// ============================================================================

export const QuestionCategorySchema = z.enum([
  "technical_deep_dive",
  "gap_probe",
  "behavioral",
]);
export type QuestionCategory = z.infer<typeof QuestionCategorySchema>;

export const InterviewQuestionSchema = z.object({
  id: z.string(),
  category: QuestionCategorySchema,
  question: z.string(),
  targetClaimOrGap: z.string(),
  relatedCriterionLabel: z.string().optional(),
  sourceQuote: z.string().optional(),
  lineStart: z.number().int().optional(),
  lineEnd: z.number().int().optional(),
  whatToListenFor: z.string(),
  strongAnswer: z.string(),
  weakAnswer: z.string(),
});
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;

export const InterviewGuideLLMOutputSchema = z.object({
  focusSummary: z.string(),
  recommendedDurationMinutes: z.number().int().min(15).max(120),
  technical: z.array(
    z.object({
      question: z.string(),
      targetClaimOrGap: z.string(),
      relatedCriterionLabel: z.string().optional(),
      sourceQuote: z.string().optional(),
      whatToListenFor: z.string(),
      strongAnswer: z.string(),
      weakAnswer: z.string(),
    })
  ),
  gapProbing: z.array(
    z.object({
      question: z.string(),
      targetClaimOrGap: z.string(),
      relatedCriterionLabel: z.string().optional(),
      whatToListenFor: z.string(),
      strongAnswer: z.string(),
      weakAnswer: z.string(),
    })
  ),
  behavioral: z.array(
    z.object({
      question: z.string(),
      targetClaimOrGap: z.string(),
      whatToListenFor: z.string(),
      strongAnswer: z.string(),
      weakAnswer: z.string(),
    })
  ),
});
export type InterviewGuideLLMOutput = z.infer<typeof InterviewGuideLLMOutputSchema>;

export const InterviewGuideDetailSchema = z.object({
  focusSummary: z.string(),
  recommendedDurationMinutes: z.number(),
  technical: z.array(InterviewQuestionSchema),
  gapProbing: z.array(InterviewQuestionSchema),
  behavioral: z.array(InterviewQuestionSchema),
  model: z.string(),
  generatedAt: z.string(),
});
export type InterviewGuideDetail = z.infer<typeof InterviewGuideDetailSchema>;

// ============================================================================
// Candidate List, Detail & Comparison Payloads
// ============================================================================

export const CandidateListItemSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  headline: z.string().nullable(),
  yearsExperience: z.number().nullable(),
  fileName: z.string(),
  fileType: z.enum(["pdf", "docx"]),
  status: CandidateStatusSchema,
  error: z.string().nullable(),
  overallScore: z.number().nullable(),
  cappedByMustHave: z.boolean(),
  metCount: z.number(),
  partialCount: z.number(),
  missingCount: z.number(),
  redFlagCount: z.number(),
  verifiedCitationCount: z.number(),
  summary: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CandidateListItem = z.infer<typeof CandidateListItemSchema>;

export const ResumeChunkMetaSchema = z.object({
  chunkKey: z.string(),
  section: ResumeSectionSchema,
  lineStart: z.number(),
  lineEnd: z.number(),
  text: z.string(),
});
export type ResumeChunkMeta = z.infer<typeof ResumeChunkMetaSchema>;

export const CandidateDetailSchema = CandidateListItemSchema.extend({
  lines: z.array(z.string()),
  chunks: z.array(ResumeChunkMetaSchema),
  evaluation: EvaluationDetailSchema.nullable(),
  guide: InterviewGuideDetailSchema.nullable(),
});
export type CandidateDetail = z.infer<typeof CandidateDetailSchema>;

export const ComparePayloadSchema = z.object({
  job: JobDetailSchema,
  candidates: z.array(CandidateDetailSchema),
});
export type ComparePayload = z.infer<typeof ComparePayloadSchema>;

