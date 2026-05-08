// optimai_get_search — fetch a single search by ID and return its current status/result.

import { z } from "zod";
import type { OptimAIClient } from "../client.js";
import { formatResult } from "./format.js";

export const getSearchInputSchema = z.object({
  id: z
    .string()
    .uuid()
    .describe("The search ID returned by optimai_search or optimai_list_searches"),
});

export type GetSearchInput = z.infer<typeof getSearchInputSchema>;

export async function getSearch(
  client: OptimAIClient,
  input: GetSearchInput
): Promise<string> {
  const record = await client.getSearch(input.id);
  return formatResult(record);
}
