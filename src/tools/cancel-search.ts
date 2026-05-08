// optimai_cancel_search — cancel a running search by ID.

import { z } from "zod";
import type { OptimAIClient } from "../client.js";

export const cancelSearchInputSchema = z.object({
  id: z
    .string()
    .uuid()
    .describe("The search ID to cancel"),
});

export type CancelSearchInput = z.infer<typeof cancelSearchInputSchema>;

export async function cancelSearch(
  client: OptimAIClient,
  input: CancelSearchInput
): Promise<string> {
  const result = await client.cancelSearch(input.id);
  return (
    `Search **${result.id}** has been cancelled.\n` +
    `Cancelled at: ${result.cancelled_at}`
  );
}
