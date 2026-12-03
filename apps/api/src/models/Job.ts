import mongoose, { Schema, type InferSchemaType } from "mongoose";

const CriterionSubSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    kind: {
      type: String,
      enum: ["must_have", "nice_to_have"],
      required: true,
    },
    weight: { type: Number, required: true, min: 1, max: 10 },
  },
  { _id: false }
);

const JobSchema = new Schema(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: { type: String, required: true, trim: true },
    department: { type: String, default: "", trim: true },
    location: { type: String, default: "Remote", trim: true },
    employmentType: {
      type: String,
      enum: ["Full-time", "Contract", "Part-time", "Advisory"],
      default: "Full-time",
    },
    description: { type: String, required: true },
    rubric: { type: [CriterionSubSchema], required: true, default: [] },
    status: {
      type: String,
      enum: ["open", "paused", "archived"],
      default: "open",
      index: true,
    },
  },
  { timestamps: true }
);

JobSchema.index({ orgId: 1, updatedAt: -1 });

export type JobDoc = InferSchemaType<typeof JobSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const JobModel =
  (mongoose.models.Job as mongoose.Model<JobDoc>) ||
  mongoose.model<JobDoc>("Job", JobSchema);

