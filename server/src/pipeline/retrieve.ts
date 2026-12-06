import type { Criterion, ResumeSection } from "../shared/index.js";
import type mongoose from "mongoose";
import type { AIProvider } from "../ai/provider.js";
import { getDatabaseMode, markVectorSearchFallback } from "../config/db.js";
import { env } from "../config/env.js";
import { ResumeChunkModel, type ResumeChunkDoc } from "../models/ResumeChunk.js";

export interface EvidenceChunk {
  chunkKey: string;
  section: ResumeSection;
  lineStart: number;
  lineEnd: number;
  lines: string[];
  text: string;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    const va = a[i]!;
    const vb = b[i]!;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function queryAtlasVectorSearch(opts: {
  orgId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  queryVector: number[];
  limit: number;
}): Promise<ResumeChunkDoc[] | null> {
  if (getDatabaseMode() !== "atlas") {
    return null;
  }

  try {
    const results = await ResumeChunkModel.aggregate<ResumeChunkDoc>([
      {
        $vectorSearch: {
          index: env.VECTOR_INDEX_NAME,
          path: "embedding",
          queryVector: opts.queryVector,
          numCandidates: 50,
          limit: opts.limit,
          filter: {
            candidateId: opts.candidateId,
            orgId: opts.orgId,
          },
        },
      },
    ]);

    return results.length > 0 ? results : null;
  } catch {
    markVectorSearchFallback();
    return null;
  }
}

/**
 * Retrieves top-k relevant chunks per rubric criterion via MongoDB Atlas $vectorSearch
 * (with automatic exact-cosine fallback if running on in-memory Mongo or while an Atlas
 * search index is still building), always including summary & skills chunks, and deduplicating
 * into a clean, line-ordered EvidenceChunk pack.
 */
export async function retrieveEvidencePack(opts: {
  orgId: mongoose.Types.ObjectId;
  candidateId: mongoose.Types.ObjectId;
  rubric: Criterion[];
  provider: AIProvider;
  topKPerCriterion?: number;
}): Promise<EvidenceChunk[]> {
  const { orgId, candidateId, rubric, provider, topKPerCriterion = 5 } = opts;

  const allCandidateChunks = await ResumeChunkModel.find({
    orgId,
    candidateId,
  })
    .sort({ lineStart: 1 })
    .lean<ResumeChunkDoc[]>();

  if (allCandidateChunks.length === 0) return [];

  const selectedByKey = new Map<string, ResumeChunkDoc>();

  // Always include summary & skills chunks so baseline profile & stack inventory are visible
  for (const ch of allCandidateChunks) {
    if (ch.section === "summary" || ch.section === "skills") {
      selectedByKey.set(ch.chunkKey, ch);
    }
  }

  const queries = rubric.map((c) =>
    c.description ? `${c.label}: ${c.description}` : c.label
  );
  const queryVectors = await provider.embed(queries, "query");

  for (let i = 0; i < rubric.length; i++) {
    const qVec = queryVectors[i];
    if (!qVec || qVec.length === 0) continue;

    const atlasHits = await queryAtlasVectorSearch({
      orgId,
      candidateId,
      queryVector: qVec,
      limit: topKPerCriterion,
    });

    if (atlasHits && atlasHits.length > 0) {
      for (const hit of atlasHits) {
        selectedByKey.set(hit.chunkKey, hit);
      }
    } else {
      // Exact cosine similarity over the candidate's chunks
      const ranked = allCandidateChunks
        .map((ch) => ({
          ch,
          sim: cosineSimilarity(qVec, ch.embedding),
        }))
        .sort((a, b) => b.sim - a.sim)
        .slice(0, topKPerCriterion);

      for (const { ch } of ranked) {
        selectedByKey.set(ch.chunkKey, ch);
      }
    }
  }

  return Array.from(selectedByKey.values())
    .sort((a, b) => a.lineStart - b.lineStart)
    .map((ch) => ({
      chunkKey: ch.chunkKey,
      section: ch.section as ResumeSection,
      lineStart: ch.lineStart,
      lineEnd: ch.lineEnd,
      lines: ch.text.split("\n"),
      text: ch.text,
    }));
}

