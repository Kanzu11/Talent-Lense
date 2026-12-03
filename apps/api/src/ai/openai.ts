import { zodToJsonSchema } from "zod-to-json-schema";
import { env } from "../config/env.js";
import type { AIProvider, GenerateJSONOptions } from "./provider.js";

export class OpenAIProvider implements AIProvider {
  public readonly name = "openai" as const;
  public readonly modelName: string;

  constructor() {
    this.modelName = env.OPENAI_CHAT_MODEL;
  }

  async embed(texts: string[], _task: "document" | "query"): Promise<number[][]> {
    if (texts.length === 0) return [];

    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.OPENAI_EMBED_MODEL,
        input: texts,
        dimensions: env.EMBED_DIMS,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenAI embeddings error (${response.status}): ${body}`);
    }

    const data = (await response.json()) as {
      data: Array<{ index: number; embedding: number[] }>;
    };
    return data.data
      .sort((a, b) => a.index - b.index)
      .map((item) => item.embedding);
  }

  async generateJSON<T>(opts: GenerateJSONOptions<T>): Promise<T> {
    const jsonSchema = zodToJsonSchema(opts.schema, { $refStrategy: "none" });
    const systemWithSchema = `${opts.system}\n\nRespond ONLY with valid JSON conforming to this JSON Schema:\n${JSON.stringify(jsonSchema)}`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: this.modelName,
        temperature: 0.15,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemWithSchema },
          { role: "user", content: opts.prompt },
        ],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenAI chat error (${response.status}): ${body}`);
    }

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string | null } }>;
    };
    const content = data.choices[0]?.message?.content?.trim();
    if (!content) {
      throw new Error(`OpenAI returned empty content for ${opts.schemaName}`);
    }

    return opts.schema.parse(JSON.parse(content));
  }
}

