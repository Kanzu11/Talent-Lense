import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// server/.env (works from both src/config and dist/config)
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

function normalizeGeminiChatModel(raw: string): string {
  const trimmed = raw.trim().replace(/^models\//i, "");
  if (!trimmed || trimmed === "gemini-2.5-flash") {
    return "gemini-3.5-flash-lite";
  }
  return trimmed;
}

const RawEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z
    .string()
    .default("http://localhost:5180,http://localhost:5181,http://localhost:5173"),
  MONGODB_URI: z.string().optional().default(""),
  ALLOW_MEMORY_DB_FALLBACK: z
    .string()
    .optional()
    .default("true")
    .transform((v) => v !== "false" && v !== "0"),
  VECTOR_INDEX_NAME: z.string().default("resume_chunks_vector"),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default("talentlens-dev-access-secret-key-change-in-prod"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default("talentlens-dev-refresh-secret-key-change-in-prod"),

  // Transactional SMTP & Admin Emails
  EMAIL_HOST: z.string().default("smtp.gmail.com"),
  EMAIL_PORT: z.coerce.number().int().positive().default(465),
  EMAIL_USER: z.string().optional().default(""),
  EMAIL_PASS: z.string().optional().default(""),
  ADMIN_EMAIL: z.string().optional().default(""),
  SUPERADMIN_EMAIL: z.string().optional().default(""),

  // AI & Embeddings
  AI_PROVIDER: z.enum(["gemini", "openai", "mock"]).default("gemini"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_CHAT_MODEL: z
    .string()
    .default("gemini-3.5-flash-lite")
    .transform(normalizeGeminiChatModel),
  GEMINI_EMBED_MODEL: z
    .string()
    .default("gemini-embedding-001")
    .transform((v) => v.trim().replace(/^models\//i, "")),
  EMBED_DIMS: z.coerce.number().int().min(128).max(3072).default(768),
  OPENAI_API_KEY: z.string().optional().default(""),
  OPENAI_CHAT_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_EMBED_MODEL: z.string().default("text-embedding-3-small"),
});

const parsed = RawEnvSchema.parse(process.env);

function validateProductionSecrets(cfg: typeof parsed): void {
  if (cfg.NODE_ENV !== "production") return;

  const isWeakSecret = (s: string) =>
    s.length < 32 ||
    s.includes("talentlens-dev-") ||
    s.includes("replace-me-");

  if (isWeakSecret(cfg.JWT_ACCESS_SECRET) || isWeakSecret(cfg.JWT_REFRESH_SECRET)) {
    throw new Error(
      "Production startup blocked: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must each be unique random strings of at least 32 characters."
    );
  }
  if (cfg.JWT_ACCESS_SECRET === cfg.JWT_REFRESH_SECRET) {
    throw new Error(
      "Production startup blocked: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct."
    );
  }
  if (cfg.WEB_ORIGIN.trim().length === 0) {
    throw new Error("Production startup blocked: WEB_ORIGIN must be configured.");
  }
  if (/localhost|127\.0\.0\.1/i.test(cfg.WEB_ORIGIN)) {
    console.warn(
      "[TalentLens Security] Warning: WEB_ORIGIN contains localhost/127.0.0.1 while NODE_ENV=production."
    );
  }
}

validateProductionSecrets(parsed);

export function isEmailConfigured(): boolean {
  return (
    parsed.EMAIL_USER.trim().length > 0 && parsed.EMAIL_PASS.trim().length > 0
  );
}

export function resolveRoleForEmail(
  email: string,
  defaultRole: "admin" | "member"
): "superadmin" | "admin" | "member" {
  const lower = email.trim().toLowerCase();
  if (
    parsed.SUPERADMIN_EMAIL.trim() &&
    lower === parsed.SUPERADMIN_EMAIL.trim().toLowerCase()
  ) {
    return "superadmin";
  }
  if (
    parsed.ADMIN_EMAIL.trim() &&
    lower === parsed.ADMIN_EMAIL.trim().toLowerCase()
  ) {
    return "admin";
  }
  return defaultRole;
}

export function resolveEffectiveAiProvider(): "gemini" | "openai" | "mock" {
  if (process.env.FORCE_AI_PROVIDER === "mock" || parsed.NODE_ENV === "test") {
    return "mock";
  }
  if (parsed.AI_PROVIDER === "mock") {
    return "mock";
  }
  if (parsed.AI_PROVIDER === "gemini") {
    if (parsed.GEMINI_API_KEY.trim().length > 0) return "gemini";
    if (parsed.NODE_ENV === "production") {
      throw new Error("GEMINI_API_KEY is required when AI_PROVIDER=gemini in production.");
    }
    return "mock";
  }
  if (parsed.AI_PROVIDER === "openai") {
    if (parsed.OPENAI_API_KEY.trim().length > 0) return "openai";
    if (parsed.NODE_ENV === "production") {
      throw new Error("OPENAI_API_KEY is required when AI_PROVIDER=openai in production.");
    }
    return "mock";
  }
  return "mock";
}

export function resolveActiveModelName(): string {
  const provider = resolveEffectiveAiProvider();
  if (provider === "gemini") return parsed.GEMINI_CHAT_MODEL;
  if (provider === "openai") return parsed.OPENAI_CHAT_MODEL;
  return "deterministic-rag-mock-v1";
}

export const env = parsed;
