// optimai_search — blocking search tool.
// Creates a search, polls until terminal state, returns the full result.
// Architecture is designed for easy upgrade to SSE streaming (see client.ts TODO).

import { z } from "zod";
import type { OptimAIClient } from "../client.js";
import { TERMINAL_STATUSES } from "../types.js";
import { formatResult } from "./format.js";

export const searchInputSchema = z.object({
  query: z
    .string()
    .min(1)
    .max(1000)
    .describe("The search query to run on the OptimAI network"),
  timeout_seconds: z
    .number()
    .int()
    .min(10)
    .max(55)
    .optional()
    .default(45)
    .describe("Max seconds to wait for results (10-55, default 45)"),
  poll_interval_ms: z
    .number()
    .int()
    .min(500)
    .max(10000)
    .optional()
    .default(2000)
    .describe("Polling interval in ms (default 2000)"),
});

export type SearchInput = z.infer<typeof searchInputSchema>;

export async function runSearch(
  client: OptimAIClient,
  input: SearchInput
): Promise<string> {
  // Step 1: create the search
  const { id } = await client.createSearch(input.query, {
    timeout_seconds: input.timeout_seconds,
  });

  // Step 2: poll until terminal
  const deadline = Date.now() + input.timeout_seconds * 1000;
  let record = await client.getSearch(id);

  while (!TERMINAL_STATUSES.has(record.status)) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      return formatTimeout(id, record.status, input.timeout_seconds);
    }

    await sleep(Math.min(input.poll_interval_ms, remainingMs));

    if (Date.now() >= deadline) {
      return formatTimeout(id, record.status, input.timeout_seconds);
    }

    record = await client.getSearch(id);
  }

  // Step 3: return formatted result
  return formatResult(record);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function formatTimeout(
  id: string,
  status: string,
  timeoutSeconds: number
): string {
  return (
    `Search timed out after ${timeoutSeconds}s (id: ${id}, ` +
    `status: ${status}). ` +
    `Use optimai_get_search with id="${id}" to check later.`
  );
}
