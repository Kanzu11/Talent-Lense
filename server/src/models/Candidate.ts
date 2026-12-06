import mongoose, { Schema, type InferSchemaType } from "mongoose";

const CandidateSchema = new Schema(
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
    name: { type: String, required: true, trim: true },
    email: { type: String, default: null },
    headline: { type: String, default: null },
    yearsExperience: { type: Number, default: null },
    fileName: { type: String, required: true },
    fileType: { type: String, enum: ["pdf", "docx"], required: true },
    fileBuffer: { type: Buffer, select: false },
    rawText: { type: String, default: "" },
    lines: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        "queued",
        "parsing",
        "embedding",
        "evaluating",
        "generating_guide",
        "done",
        "failed",
      ],
      default: "queued",
      index: true,
    },
    error: { type: String, default: null },
    overallScore: { type: Number, default: null, index: true },
    cappedByMustHave: { type: Boolean, default: false },
    metCount: { type: Number, default: 0 },
    partialCount: { type: Number, default: 0 },
    missingCount: { type: Number, default: 0 },
    redFlagCount: { type: Number, default: 0 },
    verifiedCitationCount: { type: Number, default: 0 },
    summary: { type: String, default: null },
  },
  { timestamps: true }
);

CandidateSchema.index({ orgId: 1, jobId: 1, overallScore: -1, createdAt: -1 });

export type CandidateDoc = InferSchemaType<typeof CandidateSchema> & {
  _id: mongoose.Types.ObjectId;
  fileBuffer?: Buffer;
};

export const CandidateModel =
  (mongoose.models.Candidate as mongoose.Model<CandidateDoc>) ||
  mongoose.model<CandidateDoc>("Candidate", CandidateSchema);

