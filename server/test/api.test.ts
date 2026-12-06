import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { candidateQueue } from "../src/pipeline/queue.js";
import { ensureSeedResumeFiles } from "../src/scripts/generate-seed-files.js";
import { SEED_JOBS } from "../src/scripts/seed-data-source.js";
import { clearTestOutbox, getTestOutbox } from "../src/utils/mailer.js";

describe("TalentLens API: Auth, Org Isolation, Upload Validation & End-to-End RAG", () => {
  let mongod: MongoMemoryServer | undefined;
  let dropOnTeardown = false;
  const app = createApp();

  beforeAll(async () => {
    const customTestUri = process.env.TEST_MONGODB_URI?.trim();
    if (customTestUri) {
      await connectDatabase(customTestUri);
      dropOnTeardown = true;
      return;
    }

    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri("talentlens_test"));
  });

  afterAll(async () => {
    if (dropOnTeardown && mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase().catch(() => {});
    }
    await disconnectDatabase();
    if (mongod) {
      await mongod.stop();
    }
  });

  it("enforces organization isolation, validates uploads, and runs full RAG evaluation + exports", async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    // 1. Register Organization A & verify 6-digit email verification code
    clearTestOutbox();
    const regA = await agentA
      .post("/api/auth/register")
      .send({
        name: "Alice Hiring",
        email: "alice@agency-a.dev",
        password: "Password123!",
        organizationName: "Agency Alpha",
      })
      .expect(201);

    expect(regA.body.organization.name).toBe("Agency Alpha");
    expect(regA.body.user.emailVerified).toBe(false);
    const inviteCodeA = regA.body.organization.inviteCode as string;

    const verifyMail = getTestOutbox().find((m) => m.to === "alice@agency-a.dev");
    expect(verifyMail?.code).toMatch(/^\d{6}$/);

    const verifyRes = await agentA
      .post("/api/auth/verify-email")
      .send({ code: verifyMail!.code })
      .expect(200);
    expect(verifyRes.body.user.emailVerified).toBe(true);

    // 1b. Test password reset via email code + direct email team invite
    clearTestOutbox();
    await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "alice@agency-a.dev" })
      .expect(200);

    const resetMail = getTestOutbox().find((m) => m.to === "alice@agency-a.dev");
    expect(resetMail?.code).toMatch(/^\d{6}$/);

    await agentA
      .post("/api/auth/reset-password")
      .send({
        email: "alice@agency-a.dev",
        code: resetMail!.code,
        newPassword: "NewPassword123!",
      })
      .expect(200);

    await agentA
      .post("/api/orgs/invite/email")
      .send({ email: "sam@agency-a.dev" })
      .expect(200);
    expect(getTestOutbox().some((m) => m.to === "sam@agency-a.dev")).toBe(true);

    // 2. Register Organization B
    await agentB
      .post("/api/auth/register")
      .send({
        name: "Bob Recruiter",
        email: "bob@agency-b.dev",
        password: "Password123!",
        organizationName: "Agency Beta",
      })
      .expect(201);

    // 3. Create a Job in Organization A
    const createJobRes = await agentA
      .post("/api/jobs")
      .send(SEED_JOBS[0])
      .expect(201);

    const jobIdA = createJobRes.body.job.id as string;
    expect(mongoose.isValidObjectId(jobIdA)).toBe(true);

    // 4. Verify Organization B CANNOT access Organization A's job (strict tenant isolation)
    await agentB.get(`/api/jobs/${jobIdA}`).expect(404);
    await agentB
      .patch(`/api/jobs/${jobIdA}`)
      .send({ title: "Hijacked" })
      .expect(404);

    // 5. Verify teammate invite join flow works for Organization A
    const agentTeammate = request.agent(app);
    const joinRes = await agentTeammate
      .post("/api/auth/join")
      .send({
        name: "Teammate Sam",
        email: "sam@agency-a.dev",
        password: "Password123!",
        inviteCode: inviteCodeA,
      })
      .expect(201);
    expect(joinRes.body.organization.id).toBe(regA.body.organization.id);
    await agentTeammate.get(`/api/jobs/${jobIdA}`).expect(200);

    // 6. Reject invalid/spoofed file magic bytes
    await agentA
      .post(`/api/jobs/${jobIdA}/candidates`)
      .attach("files", Buffer.from("not a real pdf file"), {
        filename: "spoofed.pdf",
        contentType: "application/pdf",
      })
      .expect(400);

    // 7. Upload real binary PDF & DOCX resumes and run full RAG evaluation pipeline
    const seedFiles = await ensureSeedResumeFiles();
    const strongPdf = seedFiles.find((f) => f.spec.slug.includes("elena-rostova"))!;
    const partialCapPdf = seedFiles.find((f) => f.spec.slug.includes("priya-nair"))!;
    const mismatchPdf = seedFiles.find((f) => f.spec.slug.includes("tomasz-kowalski"))!;

    const uploadRes = await agentA
      .post(`/api/jobs/${jobIdA}/candidates`)
      .attach("files", strongPdf.buffer, {
        filename: strongPdf.fileName,
        contentType: "application/pdf",
      })
      .attach("files", partialCapPdf.buffer, {
        filename: partialCapPdf.fileName,
        contentType: "application/pdf",
      })
      .attach("files", mismatchPdf.buffer, {
        filename: mismatchPdf.fileName,
        contentType: "application/pdf",
      })
      .expect(202);

    expect(uploadRes.body.candidates).toHaveLength(3);

    // Wait for async RAG pipeline queue to complete
    await candidateQueue.waitForIdle();

    // 8. Fetch ranked candidate list and verify ranking order & must-have cap
    const rankedRes = await agentA
      .get(`/api/jobs/${jobIdA}/candidates`)
      .expect(200);

    const ranked = rankedRes.body.candidates as Array<{
      id: string;
      name: string;
      status: string;
      overallScore: number;
      cappedByMustHave: boolean;
      verifiedCitationCount: number;
    }>;

    expect(ranked).toHaveLength(3);
    expect(ranked.every((c) => c.status === "done")).toBe(true);
    expect(ranked[0]!.name).toContain("Elena Rostova");
    expect(ranked[0]!.overallScore).toBeGreaterThanOrEqual(80);
    expect(ranked[0]!.verifiedCitationCount).toBeGreaterThan(0);

    // Priya has strong React/Node (>50 raw) but misses the RAG/MongoDB must-have -> capped at 49
    const cappedCandidate = ranked.find((c) => c.name.includes("Priya"))!;
    expect(cappedCandidate.overallScore).toBe(49);
    expect(cappedCandidate.cappedByMustHave).toBe(true);

    // Tomasz (iOS engineer) misses all web/RAG must-haves -> low score
    const mismatchCandidate = ranked.find((c) => c.name.includes("Tomasz"))!;
    expect(mismatchCandidate.overallScore).toBeLessThan(40);

    // 9. Inspect full candidate detail, verified citations & CV line alignment
    const detailRes = await agentA
      .get(`/api/candidates/${ranked[0]!.id}`)
      .expect(200);

    const detail = detailRes.body.candidate;
    expect(detail.lines.length).toBeGreaterThan(8);
    expect(detail.evaluation.criteria.length).toBe(SEED_JOBS[0]!.rubric.length);
    expect(detail.guide.technical.length).toBeGreaterThan(0);

    // 10. Verify Side-by-Side Compare endpoint
    const compareRes = await agentA
      .get(`/api/jobs/${jobIdA}/compare?ids=${ranked[0]!.id},${ranked[1]!.id}`)
      .expect(200);
    expect(compareRes.body.candidates).toHaveLength(2);

    // 11. Verify Markdown & PDF interview guide exports
    const mdRes = await agentA
      .get(`/api/candidates/${ranked[0]!.id}/guide.md`)
      .expect(200);
    expect(mdRes.text).toContain("# Interview Guide");

    const pdfRes = await agentA
      .get(`/api/candidates/${ranked[0]!.id}/guide.pdf`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    const pdfBuf = pdfRes.body as Buffer;
    expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
});
