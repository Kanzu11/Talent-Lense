import mongoose, { Schema, type InferSchemaType } from "mongoose";

const ResumeChunkSchema = new Schema(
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
      index: true,
    },
    chunkKey: { type: String, required: true }, // e.g. "C1", "C2"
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
    text: { type: String, required: true },
    lineStart: { type: Number, required: true },
    lineEnd: { type: Number, required: true },
    embedding: { type: [Number], required: true },
  },
  {
    timestamps: true,
    collection: "resume_chunks",
  }
);

ResumeChunkSchema.index({ orgId: 1, candidateId: 1, chunkKey: 1 }, { unique: true });

export type ResumeChunkDoc = InferSchemaType<typeof ResumeChunkSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ResumeChunkModel =
  (mongoose.models.ResumeChunk as mongoose.Model<ResumeChunkDoc>) ||
  mongoose.model<ResumeChunkDoc>("ResumeChunk", ResumeChunkSchema);

