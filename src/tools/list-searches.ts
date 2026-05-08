// optimai_list_searches — list recent searches with optional filters.

import { z } from "zod";
import type { OptimAIClient } from "../client.js";

export const listSearchesInputSchema = z.object({
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .default(10)
    .describe("Number of results to return (1–100, default 10)"),
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .default(0)
    .describe("Pagination offset (default 0)"),
  status: z
    .enum([
      "pending",
      "planning",
      "searching",
      "processing",
      "aggregating",
      "completed",
      "failed",
      "cancelled",
    ])
    .optional()
    .describe("Filter by search status"),
  created_after: z
    .string()
    .datetime()
    .optional()
    .describe("ISO 8601 datetime — only return searches created after this"),
  created_before: z
    .string()
    .datetime()
    .optional()
    .describe("ISO 8601 datetime — only return searches created before this"),
});

export type ListSearchesInput = z.infer<typeof listSearchesInputSchema>;

export async function listSearches(
  client: OptimAIClient,
  input: ListSearchesInput
): Promise<string> {
  const resp = await client.listSearches(input);

  if (resp.data.length === 0) {
    return "No searches found matching the given filters.";
  }

  const lines: string[] = [];
  lines.push(
    `## Recent Searches (${resp.data.length} of ${resp.pagination.total} total)`
  );
  lines.push("");

  for (const item of resp.data) {
    const completedAt = item.completed_at
      ? ` → completed ${item.completed_at}`
      : "";
    const credits = item.credits_charged
      ? ` [${item.credits_charged} credits]`
      : "";
    lines.push(
      `**${item.id}** — \`${item.status}\`${credits}`
    );
    lines.push(`  Query: ${item.query}`);
    lines.push(`  Created: ${item.created_at}${completedAt}`);
    lines.push("");
  }

  if (resp.pagination.has_more) {
    lines.push(
      `*${resp.pagination.total - resp.pagination.offset - resp.data.length} more results available. ` +
        `Use offset=${resp.pagination.offset + resp.data.length} to fetch next page.*`
    );
  }

  return lines.join("\n");
}
