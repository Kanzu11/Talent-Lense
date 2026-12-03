import { GoogleGenAI } from "@google/genai";
import { zodToJsonSchema } from "zod-to-json-schema";
import { env } from "../config/env.js";
import type { AIProvider, GenerateJSONOptions } from "./provider.js";

function stripUnsupportedJsonSchemaKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(stripUnsupportedJsonSchemaKeys);
  }
  if (obj && typeof obj === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (k === "$schema" || k === "additionalProperties") continue;
      out[k] = stripUnsupportedJsonSchemaKeys(v);
    }
    return out;
  }
  return obj;
}

export class GeminiAIProvider implements AIProvider {
  public readonly name = "gemini" as const;
  public modelName: string;
  private readonly client: GoogleGenAI;

  constructor() {
    this.modelName = env.GEMINI_CHAT_MODEL;
    this.client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  async embed(texts: string[], task: "document" | "query"): Promise<number[][]> {
    if (texts.length === 0) return [];

    const taskType = task === "document" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY";
    const batchSize = 32;
    const allVectors: number[][] = [];

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const res = await this.client.models.embedContent({
        model: env.GEMINI_EMBED_MODEL,
        contents: batch,
        config: {
          outputDimensionality: env.EMBED_DIMS,
          taskType,
        },
      });

      if (res.embeddings && res.embeddings.length > 0) {
        for (const emb of res.embeddings) {
          allVectors.push(emb.values ?? []);
        }
      } else {
        throw new Error("Gemini embedContent returned an empty embeddings array.");
      }
    }

    return allVectors;
  }

  private async callModelJSON(model: string, opts: GenerateJSONOptions<unknown>, cleanedSchema: unknown): Promise<string> {
    const response = await this.client.models.generateContent({
      model,
      contents: opts.prompt,
      config: {
        systemInstruction: opts.system,
        temperature: 0.15,
        responseMimeType: "application/json",
        responseJsonSchema: cleanedSchema,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error(`Gemini (${model}) returned empty output for ${opts.schemaName}`);
    }
    return text;
  }

  async generateJSON<T>(opts: GenerateJSONOptions<T>): Promise<T> {
    const rawJsonSchema = zodToJsonSchema(opts.schema, {
      $refStrategy: "none",
    });
    const cleanedSchema = stripUnsupportedJsonSchemaKeys(rawJsonSchema);

    let text: string;
    try {
      text = await this.callModelJSON(
        this.modelName,
        opts as GenerateJSONOptions<unknown>,
        cleanedSchema
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // If Google deprecates or redirects a model name dynamically, adopt the suggested replacement
      const suggestedMatch = msg.match(/use\s+models\/([a-zA-Z0-9._-]+)/i);
      const fallbackModel = suggestedMatch?.[1] ?? (this.modelName !== "gemini-3.5-flash-lite" ? "gemini-3.5-flash-lite" : null);

      if (fallbackModel && fallbackModel !== this.modelName && /\b(404|NOT_FOUND|no longer available)\b/i.test(msg)) {
        this.modelName = fallbackModel;
        text = await this.callModelJSON(
          this.modelName,
          opts as GenerateJSONOptions<unknown>,
          cleanedSchema
        );
      } else {
        throw err;
      }
    }

    const parsed = JSON.parse(text) as unknown;
    return opts.schema.parse(parsed);
  }
}
