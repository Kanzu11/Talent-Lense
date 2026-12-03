import type mongoose from "mongoose";
import type { AIProvider } from "../ai/provider.js";
import { ResumeChunkModel } from "../models/ResumeChunk.js";
import type { ResumeChunkInput } from "./chunk.js";

export async function embedAndStoreChunks(opts: {
  orgId: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  chunks: ResumeChunkInput[];
  provider: AIProvider;
}): Promise<void> {
  const { orgId, jobId, candidateId, chunks, provider } = opts;

  await ResumeChunkModel.deleteMany({ orgId, candidateId });
  if (chunks.length === 0) return;

  const textsForEmbedding = chunks.map(
    (c) => `[Section: ${c.section}]\n${c.text}`
  );
  const vectors = await provider.embed(textsForEmbedding, "document");

  const docs = chunks.map((chunk, idx) => ({
    orgId,
    jobId,
    candidateId,
    chunkKey: chunk.chunkKey,
    section: chunk.section,
    text: chunk.text,
    lineStart: chunk.lineStart,
    lineEnd: chunk.lineEnd,
    embedding: vectors[idx] ?? [],
  }));

  await ResumeChunkModel.insertMany(docs);
}

