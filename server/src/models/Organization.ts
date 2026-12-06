import crypto from "node:crypto";
import mongoose, { Schema, type InferSchemaType } from "mongoose";

const OrganizationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    inviteCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: () => `tl_${crypto.randomBytes(9).toString("base64url")}`,
    },
  },
  { timestamps: true }
);

export type OrganizationDoc = InferSchemaType<typeof OrganizationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const OrganizationModel =
  (mongoose.models.Organization as mongoose.Model<OrganizationDoc>) ||
  mongoose.model<OrganizationDoc>("Organization", OrganizationSchema);

