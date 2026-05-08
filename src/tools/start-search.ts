// optimai_start_search - create a search and return immediately with its ID.

import { z } from "zod";
import type { OptimAIClient } from "../client.js";

export const startSearchInputSchema = z.object({
  query: z
    .string()
    .min(1)
    .max(1000)
    .describe("The search query to start on the OptimAI network"),
});

export type StartSearchInput = z.infer<typeof startSearchInputSchema>;

export async function startSearch(
  client: OptimAIClient,
  input: StartSearchInput
): Promise<string> {
  const search = await client.createSearch(input.query);

  const lines: string[] = [];
  lines.push("## Search Started");
  lines.push(`**Query:** ${search.query}`);
  lines.push(`**Search ID:** ${search.id}`);
  lines.push(`**Status:** ${search.status}`);
  lines.push("");
  lines.push(
    "Expected completion time: OptimAI searches commonly take 60-90 seconds. " +
      `Use optimai_get_search with id="${search.id}" to check progress and fetch the final result.`
  );

  return lines.join("\n");
}
