import { createApp } from "./app.js";
import { getAIProvider } from "./ai/provider.js";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { UserModel } from "./models/User.js";
import { candidateQueue } from "./pipeline/queue.js";
import { runSeedData } from "./scripts/seed-lib.js";

async function main() {
  const dbInfo = await connectDatabase();
  const provider = getAIProvider();

  console.log(
    `[TalentLens API] Database connected (${dbInfo.mode}) | AI provider: ${provider.name} (${provider.modelName})`
  );

  // When running with ephemeral in-memory Mongo in local dev, auto-seed sample workspace once
  if (dbInfo.mode === "memory") {
    const existingUsers = await UserModel.countDocuments();
    if (existingUsers === 0) {
      console.log("[TalentLens API] Ephemeral dev DB detected — seeding sample agency, jobs & resumes...");
      await runSeedData({ runPipeline: true });
      console.log("[TalentLens API] Demo workspace ready: demo@talentlens.dev / DemoPass123!");
    }
  } else {
    const recovered = await candidateQueue.recoverInterrupted();
    if (recovered > 0) {
      console.log(`[TalentLens API] Re-queued ${recovered} interrupted candidate evaluation(s).`);
    }
  }

  const app = createApp();
  const host = env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1";
  app.listen(env.PORT, host, () => {
    console.log(`[TalentLens API] Listening on http://${host}:${env.PORT}`);
  });
}

main().catch((err) => {
  console.error("[TalentLens API] Fatal startup error:", err);
  process.exit(1);
});
