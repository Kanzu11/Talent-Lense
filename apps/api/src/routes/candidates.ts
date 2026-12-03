import { Router } from "express";
import mongoose from "mongoose";
import { HttpError } from "../middleware/errorHandler.js";
import { orgScope, requireAuth } from "../middleware/requireAuth.js";
import { CandidateModel } from "../models/Candidate.js";
import { EvaluationModel } from "../models/Evaluation.js";
import { InterviewGuideModel } from "../models/InterviewGuide.js";
import { JobModel } from "../models/Job.js";
import { ResumeChunkModel } from "../models/ResumeChunk.js";
import { candidateQueue } from "../pipeline/queue.js";
import {
  renderGuideMarkdown,
  renderGuidePdfBuffer,
} from "../utils/exportGuide.js";
import {
  serializeCandidateDetail,
  serializeCandidateListItem,
  serializeEvaluation,
  serializeGuide,
} from "../utils/serializers.js";

export const candidatesRouter = Router();
candidatesRouter.use(requireAuth);

candidatesRouter.get("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid candidate ID");
    }
    const candidate = await CandidateModel.findOne({
      _id: req.params.id,
      ...orgScope(req),
    });
    if (!candidate) throw new HttpError(404, "Candidate not found");

    const [chunks, evaluation, guide] = await Promise.all([
      ResumeChunkModel.find({
        candidateId: candidate._id,
        ...orgScope(req),
      }).sort({ lineStart: 1 }),
      EvaluationModel.findOne({
        candidateId: candidate._id,
        ...orgScope(req),
      }),
      InterviewGuideModel.findOne({
        candidateId: candidate._id,
        ...orgScope(req),
      }),
    ]);

    res.json({
      candidate: serializeCandidateDetail(candidate, chunks, evaluation, guide),
    });
  } catch (err) {
    next(err);
  }
});

candidatesRouter.post("/:id/reevaluate", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid candidate ID");
    }
    const candidate = await CandidateModel.findOne({
      _id: req.params.id,
      ...orgScope(req),
    });
    if (!candidate) throw new HttpError(404, "Candidate not found");

    candidate.status = "queued";
    candidate.error = null;
    await candidate.save();

    candidateQueue.enqueue(candidate._id);

    res.json({ candidate: serializeCandidateListItem(candidate) });
  } catch (err) {
    next(err);
  }
});

candidatesRouter.delete("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid candidate ID");
    }
    const candidate = await CandidateModel.findOneAndDelete({
      _id: req.params.id,
      ...orgScope(req),
    });
    if (!candidate) throw new HttpError(404, "Candidate not found");

    await Promise.all([
      ResumeChunkModel.deleteMany({ candidateId: candidate._id, ...orgScope(req) }),
      EvaluationModel.deleteMany({ candidateId: candidate._id, ...orgScope(req) }),
      InterviewGuideModel.deleteMany({ candidateId: candidate._id, ...orgScope(req) }),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

candidatesRouter.get("/:id/guide", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid candidate ID");
    }
    const guide = await InterviewGuideModel.findOne({
      candidateId: req.params.id,
      ...orgScope(req),
    });
    if (!guide) {
      throw new HttpError(404, "Interview guide is not ready yet.");
    }
    res.json({ guide: serializeGuide(guide) });
  } catch (err) {
    next(err);
  }
});

candidatesRouter.get("/:id/guide.md", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid candidate ID");
    }
    const candidate = await CandidateModel.findOne({
      _id: req.params.id,
      ...orgScope(req),
    });
    if (!candidate) throw new HttpError(404, "Candidate not found");

    const [job, evaluation, guide] = await Promise.all([
      JobModel.findOne({ _id: candidate.jobId, ...orgScope(req) }),
      EvaluationModel.findOne({ candidateId: candidate._id, ...orgScope(req) }),
      InterviewGuideModel.findOne({ candidateId: candidate._id, ...orgScope(req) }),
    ]);

    if (!guide) {
      throw new HttpError(404, "Interview guide is not ready yet.");
    }

    const md = renderGuideMarkdown({
      candidate: serializeCandidateListItem(candidate),
      jobTitle: job?.title ?? "Role",
      evaluation: serializeEvaluation(evaluation),
      guide: serializeGuide(guide)!,
    });

    const slug = candidate.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="interview-guide-${slug}.md"`
    );
    res.send(md);
  } catch (err) {
    next(err);
  }
});

candidatesRouter.get("/:id/guide.pdf", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new HttpError(400, "Invalid candidate ID");
    }
    const candidate = await CandidateModel.findOne({
      _id: req.params.id,
      ...orgScope(req),
    });
    if (!candidate) throw new HttpError(404, "Candidate not found");

    const [job, evaluation, guide] = await Promise.all([
      JobModel.findOne({ _id: candidate.jobId, ...orgScope(req) }),
      EvaluationModel.findOne({ candidateId: candidate._id, ...orgScope(req) }),
      InterviewGuideModel.findOne({ candidateId: candidate._id, ...orgScope(req) }),
    ]);

    if (!guide) {
      throw new HttpError(404, "Interview guide is not ready yet.");
    }

    const pdfBuffer = await renderGuidePdfBuffer({
      candidate: serializeCandidateListItem(candidate),
      jobTitle: job?.title ?? "Role",
      evaluation: serializeEvaluation(evaluation),
      guide: serializeGuide(guide)!,
    });

    const slug = candidate.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="interview-guide-${slug}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

