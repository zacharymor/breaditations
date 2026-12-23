import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

/** One structured answer from Claude. */
export async function ask<T extends z.ZodType>(
  system: string,
  input: unknown,
  schema: T
): Promise<z.infer<T>> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set.");
  }
  const client = new Anthropic({ timeout: 90_000, maxRetries: 1 });
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-6",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system,
    messages: [{ role: "user", content: JSON.stringify(input) }],
    output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
  });
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    throw new Error(`Claude gave no usable answer (${response.stop_reason}).`);
  }
  return response.parsed_output;
}
