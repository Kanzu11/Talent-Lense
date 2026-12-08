import mongoose from "mongoose";
import { env } from "./env.js";

let databaseMode: "atlas" | "memory" = "atlas";
let vectorSearchMode: "atlas" | "cosine_fallback" = "atlas";
let memoryServerInstance: { stop: () => Promise<unknown> } | null = null;

export function getDatabaseMode(): "atlas" | "memory" {
  return databaseMode;
}

export function getVectorSearchMode(): "atlas" | "cosine_fallback" {
  return vectorSearchMode;
}

export function markVectorSearchFallback(): void {
  vectorSearchMode = "cosine_fallback";
}

export async function connectDatabase(overrideUri?: string): Promise<{
  mode: "atlas" | "memory";
  uri: string;
}> {
  const targetUri = (overrideUri ?? env.MONGODB_URI).trim();

  if (targetUri.length > 0) {
    databaseMode = targetUri.includes("127.0.0.1") || targetUri.includes("localhost")
      ? "memory"
      : "atlas";
    vectorSearchMode = databaseMode === "atlas" ? "atlas" : "cosine_fallback";
    await mongoose.connect(targetUri, { serverSelectionTimeoutMS: 8000 });
    return { mode: databaseMode, uri: targetUri };
  }

  if (env.NODE_ENV === "production" || !env.ALLOW_MEMORY_DB_FALLBACK) {
    throw new Error(
      "MONGODB_URI is required. Set your MongoDB Atlas connection string in .env."
    );
  }

  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const mongod = await MongoMemoryServer.create();
  memoryServerInstance = mongod;
  const memUri = mongod.getUri("talentlens");
  databaseMode = "memory";
  vectorSearchMode = "cosine_fallback";
  await mongoose.connect(memUri);
  return { mode: "memory", uri: memUri };
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}
