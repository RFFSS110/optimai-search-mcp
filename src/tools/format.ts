// Shared result formatter — converts API response to readable text for MCP hosts.

import type { SearchRecord } from "../types.js";

export function formatResult(record: SearchRecord): string {
  if (record.status === "failed") {
    return (
      `Search failed (id: ${record.id}).\n` +
      (record.error ? `Error: ${record.error.message}` : "Unknown error.")
    );
  }

  if (record.status === "cancelled") {
    return `Search was cancelled (id: ${record.id}).`;
  }

  if (record.status !== "completed" || !record.result) {
    return (
      `Search is still in progress (id: ${record.id}, status: ${record.status}). ` +
      `Use optimai_get_search to check again later.`
    );
  }

  const r = record.result;
  const lines: string[] = [];

  lines.push(`## Search Result`);
  lines.push(`**Query:** ${record.query}`);
  lines.push(`**Search ID:** ${record.id}`);
  lines.push("");

  lines.push("### Answer");
  lines.push(r.answer);
  lines.push("");

  if (r.citations.length > 0) {
    lines.push("### Sources");
    for (const c of r.citations) {
      const title = c.title ?? c.domain ?? c.url;
      const snippet = c.snippet ? ` — ${c.snippet.slice(0, 120)}` : "";
      lines.push(`[${c.id}] **${title}**${snippet}`);
      lines.push(`    ${c.url}`);
    }
    lines.push("");
  }

  if (r.related_questions?.length) {
    lines.push("### Related Questions");
    for (const q of r.related_questions) {
      lines.push(`- ${q}`);
    }
    lines.push("");
  }

  const stats: string[] = [];
  if (r.sources_found != null) stats.push(`${r.sources_found} found`);
  if (r.sources_analyzed != null) stats.push(`${r.sources_analyzed} analyzed`);
  if (r.sources_relevant != null) stats.push(`${r.sources_relevant} relevant`);
  if (stats.length) {
    lines.push(`*Sources: ${stats.join(", ")}*`);
  }

  return lines.join("\n");
}
