import bcrypt from "bcryptjs";
import { CandidateModel } from "../models/Candidate.js";
import { EvaluationModel } from "../models/Evaluation.js";
import { InterviewGuideModel } from "../models/InterviewGuide.js";
import { JobModel } from "../models/Job.js";
import { OrganizationModel } from "../models/Organization.js";
import { ResumeChunkModel } from "../models/ResumeChunk.js";
import { UserModel } from "../models/User.js";
import { extractResumeBuffer } from "../pipeline/extract.js";
import { candidateQueue } from "../pipeline/queue.js";
import { ensureSeedResumeFiles } from "./generate-seed-files.js";
import { SEED_JOBS } from "./seed-data-source.js";

export async function runSeedData(opts: { runPipeline: boolean }): Promise<{
  orgName: string;
  demoEmail: string;
  jobsCreated: number;
  candidatesCreated: number;
}> {
  const demoEmail = "demo@talentlens.dev";

  let user = await UserModel.findOne({ email: demoEmail });
  let org = user ? await OrganizationModel.findById(user.orgId) : null;

  if (!org) {
    org = await OrganizationModel.create({
      name: "Northstar Talent Partners",
    });
  }

  if (!user) {
    const passwordHash = await bcrypt.hash("DemoPass123!", 12);
    user = await UserModel.create({
      orgId: org._id,
      name: "Claire Sterling",
      email: demoEmail,
      passwordHash,
      role: "admin",
      emailVerified: true,
    });

    // Also add a second agency recruiter so Settings -> Team looks realistic
    const secondExists = await UserModel.findOne({ email: "jordan@talentlens.dev" });
    if (!secondExists) {
      await UserModel.create({
        orgId: org._id,
        name: "Jordan Mercer",
        email: "jordan@talentlens.dev",
        passwordHash,
        role: "member",
        emailVerified: true,
      });
    }
  } else if (!user.emailVerified) {
    user.emailVerified = true;
    await user.save();
  }

  // Clean prior seed jobs & candidates for this demo org so re-running `npm run seed` is idempotent
  const oldJobs = await JobModel.find({ orgId: org._id });
  if (oldJobs.length > 0) {
    const oldJobIds = oldJobs.map((j) => j._id);
    await Promise.all([
      CandidateModel.deleteMany({ orgId: org._id, jobId: { $in: oldJobIds } }),
      ResumeChunkModel.deleteMany({ orgId: org._id, jobId: { $in: oldJobIds } }),
      EvaluationModel.deleteMany({ orgId: org._id, jobId: { $in: oldJobIds } }),
      InterviewGuideModel.deleteMany({ orgId: org._id, jobId: { $in: oldJobIds } }),
      JobModel.deleteMany({ _id: { $in: oldJobIds } }),
    ]);
  }

  const createdJobs = [];
  for (const jobSpec of SEED_JOBS) {
    const job = await JobModel.create({
      orgId: org._id,
      createdBy: user._id,
      title: jobSpec.title,
      department: jobSpec.department,
      location: jobSpec.location,
      employmentType: jobSpec.employmentType,
      description: jobSpec.description,
      rubric: jobSpec.rubric,
      status: "open",
    });
    createdJobs.push(job);
  }

  if (!opts.runPipeline) {
    return {
      orgName: org.name,
      demoEmail,
      jobsCreated: createdJobs.length,
      candidatesCreated: 0,
    };
  }

  const files = await ensureSeedResumeFiles();
  let candidatesCreated = 0;

  for (const { spec, fileName, buffer } of files) {
    const targetJob = createdJobs[spec.jobIndex];
    if (!targetJob) continue;

    const extracted = await extractResumeBuffer(buffer, fileName);
    const candidate = await CandidateModel.create({
      orgId: org._id,
      jobId: targetJob._id,
      name: spec.name,
      headline: spec.headline,
      fileName,
      fileType: extracted.fileType,
      rawText: extracted.rawText,
      lines: extracted.lines,
      status: "queued",
    });

    candidateQueue.enqueue(candidate._id);
    candidatesCreated++;
  }

  await candidateQueue.waitForIdle();

  return {
    orgName: org.name,
    demoEmail,
    jobsCreated: createdJobs.length,
    candidatesCreated,
  };
}

