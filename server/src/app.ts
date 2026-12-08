import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { getAIProvider } from "./ai/provider.js";
import { getDatabaseMode, getVectorSearchMode } from "./config/db.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import {
  apiGlobalLimiter,
  createCsrfOriginGuard,
  sanitizeRequestInput,
} from "./middleware/security.js";
import { authRouter, orgsRouter } from "./routes/auth.js";
import { candidatesRouter } from "./routes/candidates.js";
import { jobsRouter } from "./routes/jobs.js";

export function createApp() {
  const app = express();

  // Behind a hosting proxy (Render, Railway, Fly, Nginx): needed for Secure cookies & rate limiting by client IP
  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  const allowedOrigins = new Set(
    env.WEB_ORIGIN.split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  );
  if (env.NODE_ENV !== "production") {
    allowedOrigins.add("http://localhost:5180");
    allowedOrigins.add("http://localhost:5173");
    allowedOrigins.add("http://localhost:5174");
  }

  app.use(
    cors({
      origin: Array.from(allowedOrigins),
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
      exposedHeaders: [
        "Content-Disposition",
        "RateLimit-Limit",
        "RateLimit-Remaining",
        "RateLimit-Reset",
      ],
    })
  );

  app.use(createCsrfOriginGuard(allowedOrigins));
  app.use(express.json({ limit: "512kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  app.use(cookieParser());
  app.use(sanitizeRequestInput);
  app.use("/api", apiGlobalLimiter);

  app.get("/", (_req, res) => {
    res.json({ ok: true, service: "TalentLens API" });
  });

  app.get("/api/health", (_req, res) => {
    if (env.NODE_ENV === "production") {
      res.json({ ok: true });
      return;
    }
    const provider = getAIProvider();
    res.json({
      ok: true,
      aiProvider: provider.name,
      aiModel: provider.modelName,
      databaseMode: getDatabaseMode(),
      vectorSearchMode: getVectorSearchMode(),
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/orgs", orgsRouter);
  app.use("/api/jobs", jobsRouter);
  app.use("/api/candidates", candidatesRouter);

  app.use("/api/*", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });

  app.use(errorHandler);

  return app;
}
