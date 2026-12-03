import mongoose, { Schema, type InferSchemaType } from "mongoose";

const VerifiedCitationSubSchema = new Schema(
  {
    chunkId: { type: String, required: true },
    quote: { type: String, required: true },
    verified: { type: Boolean, required: true },
    similarity: { type: Number, required: true },
    section: {
      type: String,
      enum: [
        "summary",
        "experience",
        "projects",
        "skills",
        "education",
        "certifications",
        "general",
      ],
      required: true,
    },
    lineStart: { type: Number, required: true },
    lineEnd: { type: Number, required: true },
  },
  { _id: false }
);

const CriterionEvaluationSubSchema = new Schema(
  {
    criterionId: { type: String, required: true },
    label: { type: String, required: true },
    kind: { type: String, enum: ["must_have", "nice_to_have"], required: true },
    weight: { type: Number, required: true },
    score: { type: Number, required: true },
    verdict: {
      type: String,
      enum: ["met", "partial", "missing", "unclear"],
      required: true,
    },
    reasoning: { type: String, required: true },
    citations: { type: [VerifiedCitationSubSchema], default: [] },
  },
  { _id: false }
);

const RedFlagSubSchema = new Schema(
  {
    severity: { type: String, enum: ["high", "medium", "low"], required: true },
    title: { type: String, required: true },
    detail: { type: String, required: true },
    lineStart: { type: Number },
    lineEnd: { type: Number },
  },
  { _id: false }
);

const EvaluationSchema = new Schema(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
      index: true,
    },
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
      unique: true,
      index: true,
    },
    overallScore: { type: Number, required: true },
    rawWeightedScore: { type: Number, required: true },
    cappedByMustHave: { type: Boolean, default: false },
    summary: { type: String, required: true },
    criteria: { type: [CriterionEvaluationSubSchema], default: [] },
    redFlags: { type: [RedFlagSubSchema], default: [] },
    missingMustHaves: { type: [String], default: [] },
    verifiedCitationCount: { type: Number, default: 0 },
    totalCitationCount: { type: Number, default: 0 },
    model: { type: String, required: true },
  },
  { timestamps: true }
);

export type EvaluationDoc = InferSchemaType<typeof EvaluationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const EvaluationModel =
  (mongoose.models.Evaluation as mongoose.Model<EvaluationDoc>) ||
  mongoose.model<EvaluationDoc>("Evaluation", EvaluationSchema);

