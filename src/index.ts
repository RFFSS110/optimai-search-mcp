#!/usr/bin/env node
// MCP server entry point — registers all tools and starts Stdio transport.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { OptimAIClient } from "./client.js";
import { startSearchInputSchema, startSearch } from "./tools/start-search.js";
import { searchInputSchema, runSearch } from "./tools/search.js";
import { getSearchInputSchema, getSearch } from "./tools/get-search.js";
import { listSearchesInputSchema, listSearches } from "./tools/list-searches.js";
import { cancelSearchInputSchema, cancelSearch } from "./tools/cancel-search.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const client = new OptimAIClient(config);

  const server = new McpServer({
    name: "optimai-search",
    version: "0.1.0",
  });

  // -- optimai_start_search ---------------------------------------------------
  server.tool(
    "optimai_start_search",
    "Start a Web3-focused AI search on the OptimAI decentralised network and return immediately " +
      "with a search ID. Use this because searches commonly take 60-90 seconds or the MCP host has " +
      "short tool-call timeouts. Call optimai_get_search with the returned ID to check progress " +
      "and fetch the final answer.",
    startSearchInputSchema.shape,
    async (input) => {
      const parsed = startSearchInputSchema.parse(input);
      const text = await startSearch(client, parsed);
      return { content: [{ type: "text", text }] };
    }
  );

  // ── optimai_search ─────────────────────────────────────────────────────────
  server.tool(
    "optimai_search",
    "Run a Web3-focused AI search on the OptimAI decentralised network. " +
      "Waits briefly for results and returns a structured answer with citations when ready. " +
      "If the search is still running, it returns the search ID so optimai_get_search can fetch it later. " +
      "Use this when the user wants up-to-date information about crypto, " +
      "DeFi, NFTs, blockchain projects, or any on-chain topic.",
    searchInputSchema.shape,
    async (input) => {
      const parsed = searchInputSchema.parse(input);
      const text = await runSearch(client, parsed);
      return { content: [{ type: "text", text }] };
    }
  );

  // ── optimai_get_search ─────────────────────────────────────────────────────
  server.tool(
    "optimai_get_search",
    "Retrieve the current status and result of a previously created search by its ID. " +
      "Useful for checking on a search that was started earlier or is still in progress.",
    getSearchInputSchema.shape,
    async (input) => {
      const parsed = getSearchInputSchema.parse(input);
      const text = await getSearch(client, parsed);
      return { content: [{ type: "text", text }] };
    }
  );

  // ── optimai_list_searches ──────────────────────────────────────────────────
  server.tool(
    "optimai_list_searches",
    "List recent searches made with this API key. " +
      "Supports filtering by status, date range, and pagination.",
    listSearchesInputSchema.shape,
    async (input) => {
      const parsed = listSearchesInputSchema.parse(input);
      const text = await listSearches(client, parsed);
      return { content: [{ type: "text", text }] };
    }
  );

  // ── optimai_cancel_search ──────────────────────────────────────────────────
  server.tool(
    "optimai_cancel_search",
    "Cancel a running or pending search by its ID. " +
      "Completed, failed, or already-cancelled searches cannot be cancelled.",
    cancelSearchInputSchema.shape,
    async (input) => {
      const parsed = cancelSearchInputSchema.parse(input);
      const text = await cancelSearch(client, parsed);
      return { content: [{ type: "text", text }] };
    }
  );

  // ── Start ──────────────────────────────────────────────────────────────────
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Log to stderr only — stdout is reserved for the MCP protocol
  process.stderr.write("OptimAI MCP Search server started\n");
}

main().catch((err) => {
  process.stderr.write(`Fatal: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
