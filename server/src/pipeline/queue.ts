import type mongoose from "mongoose";
import { getAIProvider } from "../ai/provider.js";
import { CandidateModel } from "../models/Candidate.js";
import { JobModel } from "../models/Job.js";
import { chunkResumeLines } from "./chunk.js";
import { embedAndStoreChunks } from "./embed.js";
import { evaluateCandidateWithEvidence } from "./evaluate.js";
import { extractResumeBuffer } from "./extract.js";
import { generateCandidateInterviewGuide } from "./guide.js";
import { retrieveEvidencePack } from "./retrieve.js";

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 5): Promise<T> {
  let attempt = 0;
  let lastErr: unknown;
  while (attempt < maxAttempts) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      attempt++;
      const msg = err instanceof Error ? err.message : String(err);
      const isRateLimit = /\b(429|RESOURCE_EXHAUSTED|quota|rate)\b/i.test(msg);
      const isTransient =
        isRateLimit || /\b(500|502|503|504|timeout|overloaded)\b/i.test(msg);
      if (!isTransient || attempt >= maxAttempts) {
        throw err;
      }
      const delayMs = isRateLimit
        ? 4500 * attempt
        : 600 * Math.pow(2, attempt - 1);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

export async function processCandidatePipeline(
  candidateId: mongoose.Types.ObjectId | string
): Promise<void> {
  const candidate = await CandidateModel.findById(candidateId).select("+fileBuffer");
  if (!candidate) return;

  const job = await JobModel.findOne({ _id: candidate.jobId, orgId: candidate.orgId });
  if (!job) {
    await CandidateModel.updateOne(
      { _id: candidate._id },
      { $set: { status: "failed", error: "Parent job role no longer exists." } }
    );
    return;
  }

  const provider = getAIProvider();

  try {
    let lines = candidate.lines;
    let rawText = candidate.rawText;

    if (!lines || lines.length === 0) {
      await CandidateModel.updateOne(
        { _id: candidate._id },
        { $set: { status: "parsing", error: null } }
      );

      if (!candidate.fileBuffer || candidate.fileBuffer.length === 0) {
        throw new Error("Missing uploaded resume buffer for text extraction.");
      }

      const extracted = await extractResumeBuffer(
        candidate.fileBuffer,
        candidate.fileName
      );
      lines = extracted.lines;
      rawText = extracted.rawText;

      await CandidateModel.updateOne(
        { _id: candidate._id },
        {
          $set: {
            rawText,
            lines,
            fileType: extracted.fileType,
          },
        }
      );
    }

    await CandidateModel.updateOne(
      { _id: candidate._id },
      { $set: { status: "embedding", error: null } }
    );

    const chunks = chunkResumeLines(lines);
    await withRetry(() =>
      embedAndStoreChunks({
        orgId: candidate.orgId,
        jobId: candidate.jobId,
        candidateId: candidate._id,
        chunks,
        provider,
      })
    );

    await CandidateModel.updateOne(
      { _id: candidate._id },
      { $set: { status: "evaluating" } }
    );

    const evidenceChunks = await withRetry(() =>
      retrieveEvidencePack({
        orgId: candidate.orgId,
        candidateId: candidate._id,
        rubric: job.rubric.map((c) => ({
          id: c.id,
          label: c.label,
          description: c.description ?? "",
          kind: c.kind,
          weight: c.weight,
        })),
        provider,
      })
    );

    const evalOutcome = await withRetry(() =>
      evaluateCandidateWithEvidence({
        orgId: candidate.orgId,
        jobId: candidate.jobId,
        candidateId: candidate._id,
        jobTitle: job.title,
        jobDescription: job.description,
        rubric: job.rubric.map((c) => ({
          id: c.id,
          label: c.label,
          description: c.description ?? "",
          kind: c.kind,
          weight: c.weight,
        })),
        allLines: lines,
        evidenceChunks,
        provider,
      })
    );

    await CandidateModel.updateOne(
      { _id: candidate._id },
      { $set: { status: "generating_guide" } }
    );

    await withRetry(() =>
      generateCandidateInterviewGuide({
        orgId: candidate.orgId,
        jobId: candidate.jobId,
        candidateId: candidate._id,
        jobTitle: job.title,
        jobDescription: job.description,
        candidateName: evalOutcome.candidateName,
        criteria: evalOutcome.criteria,
        provider,
      })
    );

    // Clear raw binary buffer once done to keep DB storage lean while preserving lines & chunks
    await CandidateModel.updateOne(
      { _id: candidate._id },
      {
        $set: { status: "done", error: null },
        $unset: { fileBuffer: 1 },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Pipeline execution failed";
    await CandidateModel.updateOne(
      { _id: candidate._id },
      { $set: { status: "failed", error: message } }
    );
  }
}

class CandidatePipelineQueue {
  private readonly pending: string[] = [];
  private readonly inFlight = new Set<string>();
  private readonly idleWaiters: Array<() => void> = [];
  private readonly concurrency = 3;

  enqueue(candidateId: mongoose.Types.ObjectId | string): void {
    const id = String(candidateId);
    if (this.inFlight.has(id) || this.pending.includes(id)) return;
    this.pending.push(id);
    this.pump();
  }

  private pump(): void {
    while (this.inFlight.size < this.concurrency && this.pending.length > 0) {
      const nextId = this.pending.shift()!;
      this.inFlight.add(nextId);
      processCandidatePipeline(nextId)
        .catch(() => {
          // Errors are persisted onto Candidate.status = "failed"
        })
        .finally(() => {
          this.inFlight.delete(nextId);
          this.pump();
          if (this.inFlight.size === 0 && this.pending.length === 0) {
            while (this.idleWaiters.length > 0) {
              this.idleWaiters.shift()?.();
            }
          }
        });
    }
  }

  async waitForIdle(): Promise<void> {
    if (this.inFlight.size === 0 && this.pending.length === 0) return;
    await new Promise<void>((resolve) => {
      this.idleWaiters.push(resolve);
    });
  }

  async recoverInterrupted(): Promise<number> {
    const interrupted = await CandidateModel.find({
      status: {
        $in: ["queued", "parsing", "embedding", "evaluating", "generating_guide"],
      },
    }).select("_id");

    for (const doc of interrupted) {
      this.enqueue(doc._id);
    }
    return interrupted.length;
  }
}

export const candidateQueue = new CandidatePipelineQueue();
