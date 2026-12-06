import mongoose, { Schema, type InferSchemaType } from "mongoose";

const QuestionSubSchema = new Schema(
  {
    id: { type: String, required: true },
    category: {
      type: String,
      enum: ["technical_deep_dive", "gap_probe", "behavioral"],
      required: true,
    },
    question: { type: String, required: true },
    targetClaimOrGap: { type: String, required: true },
    relatedCriterionLabel: { type: String },
    sourceQuote: { type: String },
    lineStart: { type: Number },
    lineEnd: { type: Number },
    whatToListenFor: { type: String, required: true },
    strongAnswer: { type: String, required: true },
    weakAnswer: { type: String, required: true },
  },
  { _id: false }
);

const InterviewGuideSchema = new Schema(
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
    focusSummary: { type: String, required: true },
    recommendedDurationMinutes: { type: Number, default: 45 },
    technical: { type: [QuestionSubSchema], default: [] },
    gapProbing: { type: [QuestionSubSchema], default: [] },
    behavioral: { type: [QuestionSubSchema], default: [] },
    model: { type: String, required: true },
  },
  { timestamps: true }
);

export type InterviewGuideDoc = InferSchemaType<typeof InterviewGuideSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const InterviewGuideModel =
  (mongoose.models.InterviewGuide as mongoose.Model<InterviewGuideDoc>) ||
  mongoose.model<InterviewGuideDoc>("InterviewGuide", InterviewGuideSchema);

