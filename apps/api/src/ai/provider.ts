import type { z } from "zod";
import { resolveActiveModelName, resolveEffectiveAiProvider } from "../config/env.js";
import { GeminiAIProvider } from "./gemini.js";
import { MockAIProvider } from "./mock.js";
import { OpenAIProvider } from "./openai.js";

export interface GenerateJSONOptions<T> {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  schemaName: string;
}

export interface AIProvider {
  readonly name: "gemini" | "openai" | "mock";
  readonly modelName: string;
  embed(texts: string[], task: "document" | "query"): Promise<number[][]>;
  generateJSON<T>(opts: GenerateJSONOptions<T>): Promise<T>;
}

let cachedProvider: AIProvider | null = null;
let overrideProvider: AIProvider | null = null;

export function setAIProviderOverride(provider: AIProvider | null): void {
  overrideProvider = provider;
}

export function getAIProvider(): AIProvider {
  if (overrideProvider) return overrideProvider;
  const effective = resolveEffectiveAiProvider();
  if (cachedProvider && cachedProvider.name === effective) {
    return cachedProvider;
  }

  if (effective === "gemini") {
    cachedProvider = new GeminiAIProvider();
  } else if (effective === "openai") {
    cachedProvider = new OpenAIProvider();
  } else {
    cachedProvider = new MockAIProvider(resolveActiveModelName());
  }
  return cachedProvider;
}

