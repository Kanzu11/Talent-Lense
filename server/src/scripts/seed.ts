import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { CandidateModel } from "../models/Candidate.js";
import { runSeedData } from "./seed-lib.js";

async function main() {
  const noAi = process.argv.includes("--no-ai");
  const dbInfo = await connectDatabase();
  console.log(`[Seed] Connected to MongoDB (${dbInfo.mode}). Seeding workspace...`);

  const summary = await runSeedData({ runPipeline: !noAi });
  console.log(
    `[Seed] Completed: org="${summary.orgName}", user="${summary.demoEmail}" (password: DemoPass123!), jobs=${summary.jobsCreated}, candidates=${summary.candidatesCreated}`
  );

  if (!noAi) {
    const scored = await CandidateModel.find()
      .sort({ overallScore: -1 })
      .select("name status overallScore cappedByMustHave verifiedCitationCount error")
      .lean();
    for (const c of scored) {
      console.log(
        `  - ${c.name}: status=${c.status}, score=${c.overallScore ?? "null"}${c.cappedByMustHave ? " (capped)" : ""}, verifiedQuotes=${c.verifiedCitationCount}${c.error ? `, error=${c.error}` : ""}`
      );
    }
  }

  await disconnectDatabase();
}

main().catch((err) => {
  console.error("[Seed] Fatal error:", err);
  process.exit(1);
});

