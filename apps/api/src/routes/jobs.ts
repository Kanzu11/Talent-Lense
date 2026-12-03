import {
  CreateJobInputSchema,
  CriterionSchema,
  SuggestRubricInputSchema,
  UpdateJobInputSchema,
} from "@talentlens/shared";
import { Router } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { z } from "zod";
import { SUGGEST_RUBRIC_SYSTEM_PROMPT } from "../ai/prompts.js";
import { getAIProvider } from "../ai/provider.js";
import { HttpError } from "../middleware/errorHandler.js";
import { orgScope, requireAuth } from "../middleware/requireAuth.js";
import { CandidateModel } from "../models/Candidate.js";
import { EvaluationModel } from "../models/Evaluation.js";
import { InterviewGuideModel } from "../models/InterviewGuide.js";
import { JobModel } from "../models/Job.js";
import { ResumeChunkModel } from "../models/ResumeChunk.js";
import { detectAndValidateFileType } from "../pipeline/extract.js";
import { candidateQueue } from "../pipeline/queue.js";
import {
  serializeCandidateDetail,
  serializeCandidateListItem,
  serializeJobDetail,
  serializeJobSummary,
  type JobCandidateStats,
} from "../utils/serializers.js";

export const jobsRouter = Router();
jobsRouter.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 25,
  },
});

async function computeStatsByJobIds(
  orgId: mongoose.Types.ObjectId,
  jobIds: mongoose.Types.ObjectId[]
): Promise<Map<string, JobCandidateStats>> {
  const map = new Map<string, JobCandidateStats>();
  for (const id of jobIds) {
    map.set(String(id), {
      candidateCount: 0,
      evaluatedCount: 0,
      processingCount: 0,
      topScore: null,
    });
  }
  if (jobIds.length === 0) return map;

  const agg = await CandidateModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    candidateCount: number;
    evaluatedCount: number;
    processingCount: number;
    topScore: number | null;
  }>([
    { $match: { orgId, jobId: { $in: jobIds } } },
    {
      $group: {
        _id: "$jobId",
        candidateCount: { $sum: 1 },
        evaluatedCount: {
          $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] },
        },
        processingCount: {
          $sum: {
            $cond: [
              {
                $in: [
                  "$status",
                  ["queued", "parsing", "embedding", "evaluating", "generating_guide"],
                ],
              },
              1,
              0,
            ],
          },
        },
        topScore: { $max: "$overallScore" },
      },
    },
  ]);

  for (const row of agg) {
    map.set(String(row._id), {
      candidateCount: row.candidateCount,
      evaluatedCount: row.evaluatedCount,
      processingCount: row.processingCount,
      topScore: row.topScore ?? null,
    });
  }
  return map;
}

function defaultNameFromFileName(fileName: string): string {
  const base = fileName.replace(/\.(pdf|docx)$/i, "");
  return base
    .replace(/[_-]+/g, " ")
    .replace(/\b(cv|resume|final|updated|\d{4})\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase()) || "Applicant";
}

jobsRouter.get("/", async (req, res, next) => {
  try {
    const statusFilter = req.query.status as string | undefined;
    const filter: Record<string, unknown> = { ...orgScope(req) };
    if (statusFilter && ["open", "paused", "archived"].includes(statusFilter)) {
      filter.status = statusFilter;
    } else {
      filter.status = { $ne: "archived" };
    }

    const jobs = await JobModel.find(filter).sort({ updatedAt: -1 });
    const statsMap = await computeStatsByJobIds(
      req.auth!.orgId,
      jobs.map((j) => j._id)
    );

    res.json({
      jobs: jobs.map((j) =>
        serializeJobSummary(j, statsMap.get(String(j._id))!)
      ),
    });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/", async (req, res, next) => {
  try {
    const input = CreateJobInputSchema.parse(req.body);
    const job = await JobModel.create({
      orgId: req.auth!.orgId,
      createdBy: req.auth!.userId,
      title: input.title,
      department: input.department,
      location: input.location,
      employmentType: input.employmentType,
      description: input.description,
      rubric: input.rubric,
      status: "open",
    });

    res.status(201).json({
      job: serializeJobDetail(job, {
        candidateCount: 0,
        evaluatedCount: 0,
        processingCount: 0,
        topScore: null,
      }),
    });
  } catch (err) {
    next(err);
  }
});

const SuggestResponseSchema = z.object({
  criteria: z.array(CriterionSchema),
});

jobsRouter.post("/rubric/suggest", async (req, res, next) => {
  try {
    const input = SuggestRubricInputSchema.parse(req.body);
    const provider = getAIProvider();
    const suggested = await provider.generateJSON({
      system: SUGGEST_RUBRIC_SYSTEM_PROMPT,
      prompt: `Role Title: ${input.title}\n\nJob Description:\n${input.description}`,
      schema: SuggestResponseSchema,
      schemaName: "SuggestRubric",
    });
    res.json({ criteria: suggested.criteria });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/:id/rubric/suggest", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid job ID");
    }
    const job = await JobModel.findOne({ _id: req.params.id, ...orgScope(req) });
    if (!job) throw new HttpError(404, "Job not found");

    const provider = getAIProvider();
    const suggested = await provider.generateJSON({
      system: SUGGEST_RUBRIC_SYSTEM_PROMPT,
      prompt: `Role Title: ${job.title}\n\nJob Description:\n${job.description}`,
      schema: SuggestResponseSchema,
      schemaName: "SuggestRubric",
    });
    res.json({ criteria: suggested.criteria });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid job ID");
    }
    const job = await JobModel.findOne({ _id: req.params.id, ...orgScope(req) });
    if (!job) throw new HttpError(404, "Job not found");

    const statsMap = await computeStatsByJobIds(req.auth!.orgId, [job._id]);
    res.json({ job: serializeJobDetail(job, statsMap.get(String(job._id))!) });
  } catch (err) {
    next(err);
  }
});

jobsRouter.patch("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid job ID");
    }
    const input = UpdateJobInputSchema.parse(req.body);
    const job = await JobModel.findOneAndUpdate(
      { _id: req.params.id, ...orgScope(req) },
      { $set: input },
      { new: true }
    );
    if (!job) throw new HttpError(404, "Job not found");

    const statsMap = await computeStatsByJobIds(req.auth!.orgId, [job._id]);
    res.json({ job: serializeJobDetail(job, statsMap.get(String(job._id))!) });
  } catch (err) {
    next(err);
  }
});

jobsRouter.delete("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid job ID");
    }
    const job = await JobModel.findOneAndUpdate(
      { _id: req.params.id, ...orgScope(req) },
      { $set: { status: "archived" } },
      { new: true }
    );
    if (!job) throw new HttpError(404, "Job not found");
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/:id/candidates", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid job ID");
    }
    const job = await JobModel.findOne({ _id: req.params.id, ...orgScope(req) });
    if (!job) throw new HttpError(404, "Job not found");

    const candidates = await CandidateModel.find({
      jobId: job._id,
      ...orgScope(req),
    });

    // Sort: evaluated candidates descending by score first, then in-progress/failed by newest
    candidates.sort((a, b) => {
      if (a.overallScore != null && b.overallScore != null) {
        return b.overallScore - a.overallScore;
      }
      if (a.overallScore != null) return -1;
      if (b.overallScore != null) return 1;
      return (
        ((b as { createdAt?: Date }).createdAt?.getTime() ?? 0) -
        ((a as { createdAt?: Date }).createdAt?.getTime() ?? 0)
      );
    });

    res.json({
      candidates: candidates.map(serializeCandidateListItem),
    });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post(
  "/:id/candidates",
  upload.array("files", 25),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new HttpError(400, "Invalid job ID");
      }
      const job = await JobModel.findOne({ _id: req.params.id, ...orgScope(req) });
      if (!job) throw new HttpError(404, "Job not found");

      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        throw new HttpError(400, "Attach at least one PDF or DOCX resume.");
      }

      // Validate all file headers upfront before queueing
      const validated = files.map((file) => {
        try {
          const fileType = detectAndValidateFileType(
            file.originalname,
            file.mimetype,
            file.buffer
          );
          return { file, fileType };
        } catch (err) {
          throw new HttpError(
            400,
            err instanceof Error ? err.message : "Invalid file upload"
          );
        }
      });

      const createdDocs = await Promise.all(
        validated.map(({ file, fileType }) =>
          CandidateModel.create({
            orgId: req.auth!.orgId,
            jobId: job._id,
            name: defaultNameFromFileName(file.originalname),
            fileName: file.originalname,
            fileType,
            fileBuffer: file.buffer,
            status: "queued",
          })
        )
      );

      for (const doc of createdDocs) {
        candidateQueue.enqueue(doc._id);
      }

      res.status(202).json({
        candidates: createdDocs.map(serializeCandidateListItem),
      });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.post("/:id/reevaluate-all", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid job ID");
    }
    const job = await JobModel.findOne({ _id: req.params.id, ...orgScope(req) });
    if (!job) throw new HttpError(404, "Job not found");

    const candidates = await CandidateModel.find({
      jobId: job._id,
      ...orgScope(req),
      "lines.0": { $exists: true },
    });

    await CandidateModel.updateMany(
      { _id: { $in: candidates.map((c) => c._id) } },
      { $set: { status: "queued", error: null } }
    );

    for (const c of candidates) {
      candidateQueue.enqueue(c._id);
    }

    res.json({ queuedCount: candidates.length });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/:id/compare", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid job ID");
    }
    const job = await JobModel.findOne({ _id: req.params.id, ...orgScope(req) });
    if (!job) throw new HttpError(404, "Job not found");

    const rawIds = String(req.query.ids ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => mongoose.isValidObjectId(s));

    if (rawIds.length < 2 || rawIds.length > 4) {
      throw new HttpError(400, "Select between 2 and 4 candidates to compare.");
    }

    const objIds = rawIds.map((id) => new mongoose.Types.ObjectId(id));
    const [candidates, evaluations, guides, chunks] = await Promise.all([
      CandidateModel.find({ _id: { $in: objIds }, jobId: job._id, ...orgScope(req) }),
      EvaluationModel.find({ candidateId: { $in: objIds }, ...orgScope(req) }),
      InterviewGuideModel.find({ candidateId: { $in: objIds }, ...orgScope(req) }),
      ResumeChunkModel.find({ candidateId: { $in: objIds }, ...orgScope(req) }).sort({
        lineStart: 1,
      }),
    ]);

    const evalMap = new Map(evaluations.map((e) => [String(e.candidateId), e]));
    const guideMap = new Map(guides.map((g) => [String(g.candidateId), g]));
    const chunkMap = new Map<string, typeof chunks>();
    for (const ch of chunks) {
      const k = String(ch.candidateId);
      const arr = chunkMap.get(k) ?? [];
      arr.push(ch);
      chunkMap.set(k, arr);
    }

    const orderedCandidates = rawIds
      .map((id) => candidates.find((c) => String(c._id) === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .map((c) =>
        serializeCandidateDetail(
          c,
          chunkMap.get(String(c._id)) ?? [],
          evalMap.get(String(c._id)) ?? null,
          guideMap.get(String(c._id)) ?? null
        )
      );

    const statsMap = await computeStatsByJobIds(req.auth!.orgId, [job._id]);
    res.json({
      job: serializeJobDetail(job, statsMap.get(String(job._id))!),
      candidates: orderedCandidates,
    });
  } catch (err) {
    next(err);
  }
});
