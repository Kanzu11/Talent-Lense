import { z } from "zod";

// ============================================================================
// Authentication & Organization Schemas (Client Forms + API Types)
// ============================================================================

export type UserRole = "superadmin" | "admin" | "member";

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

export interface SendInviteEmailInput {
  email: string;
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  orgId: string;
  createdAt: string;
}

export interface OrgSummary {
  id: string;
  name: string;
  inviteCode: string;
  memberCount: number;
  createdAt: string;
}

export interface SystemStatus {
  aiProvider: "gemini" | "openai" | "mock";
  aiModel: string;
  vectorSearchMode: "atlas" | "cosine_fallback";
  databaseMode: "atlas" | "memory";
  emailConfigured: boolean;
}

export interface AuthSession {
  user: UserSummary;
  organization: OrgSummary;
  system: SystemStatus;
}

// ============================================================================
// Job & Scoring Rubric Types
// ============================================================================

export type CriterionKind = "must_have" | "nice_to_have";

export interface Criterion {
  id: string;
  label: string;
  description?: string;
  kind: CriterionKind;
  weight: number;
}

export type JobStatus = "open" | "paused" | "archived";

export interface CreateJobInput {
  title: string;
  department?: string;
  location?: string;
  employmentType?: "Full-time" | "Contract" | "Part-time" | "Advisory";
  description: string;
  rubric: Criterion[];
}

export type UpdateJobInput = Partial<CreateJobInput> & {
  status?: JobStatus;
};

export interface SuggestRubricInput {
  title: string;
  description: string;
}

export interface JobSummary {
  id: string;
  title: string;
  department: string;
  location: string;
  employmentType: string;
  status: JobStatus;
  criteriaCount: number;
  mustHaveCount: number;
  candidateCount: number;
  evaluatedCount: number;
  processingCount: number;
  topScore: number | null;
  updatedAt: string;
  createdAt: string;
}

export interface JobDetail extends JobSummary {
  description: string;
  rubric: Criterion[];
}

// ============================================================================
// Resume Parsing, Citations & Evaluation Types
// ============================================================================

export type ResumeSection =
  | "summary"
  | "experience"
  | "projects"
  | "skills"
  | "education"
  | "certifications"
  | "general";

export type CandidateStatus =
  | "queued"
  | "parsing"
  | "embedding"
  | "evaluating"
  | "generating_guide"
  | "done"
  | "failed";

export type Verdict = "met" | "partial" | "missing" | "unclear";

export interface VerifiedCitation {
  chunkId: string;
  quote: string;
  verified: boolean;
  similarity: number;
  section: ResumeSection;
  lineStart: number;
  lineEnd: number;
}

export interface RedFlag {
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  lineStart?: number;
  lineEnd?: number;
}

export interface CriterionEvaluation {
  criterionId: string;
  label: string;
  kind: CriterionKind;
  weight: number;
  score: number;
  verdict: Verdict;
  reasoning: string;
  citations: VerifiedCitation[];
}

export interface EvaluationDetail {
  overallScore: number;
  rawWeightedScore: number;
  cappedByMustHave: boolean;
  summary: string;
  criteria: CriterionEvaluation[];
  redFlags: RedFlag[];
  missingMustHaves: string[];
  verifiedCitationCount: number;
  totalCitationCount: number;
  model: string;
  evaluatedAt: string;
}

// ============================================================================
// Tailored Interview Guide Types
// ============================================================================

export type QuestionCategory = "technical_deep_dive" | "gap_probe" | "behavioral";

export interface InterviewQuestion {
  id: string;
  category: QuestionCategory;
  question: string;
  targetClaimOrGap: string;
  relatedCriterionLabel?: string;
  sourceQuote?: string;
  lineStart?: number;
  lineEnd?: number;
  whatToListenFor: string;
  strongAnswer: string;
  weakAnswer: string;
}

export interface InterviewGuideDetail {
  focusSummary: string;
  recommendedDurationMinutes: number;
  technical: InterviewQuestion[];
  gapProbing: InterviewQuestion[];
  behavioral: InterviewQuestion[];
  model: string;
  generatedAt: string;
}

// ============================================================================
// Candidate List, Detail & Comparison Payloads
// ============================================================================

export interface CandidateListItem {
  id: string;
  jobId: string;
  name: string;
  email: string | null;
  headline: string | null;
  yearsExperience: number | null;
  fileName: string;
  fileType: "pdf" | "docx";
  status: CandidateStatus;
  error: string | null;
  overallScore: number | null;
  cappedByMustHave: boolean;
  metCount: number;
  partialCount: number;
  missingCount: number;
  redFlagCount: number;
  verifiedCitationCount: number;
  summary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeChunkMeta {
  chunkKey: string;
  section: ResumeSection;
  lineStart: number;
  lineEnd: number;
  text: string;
}

export interface CandidateDetail extends CandidateListItem {
  lines: string[];
  chunks: ResumeChunkMeta[];
  evaluation: EvaluationDetail | null;
  guide: InterviewGuideDetail | null;
}

export interface ComparePayload {
  job: JobDetail;
  candidates: CandidateDetail[];
}
