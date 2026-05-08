#!/usr/bin/env node
/**
 * Smoke test for optimai-search MCP server.
 *
 * Offline schema test:
 *   node test-mcp.mjs
 *
 * Live backend test:
 *   OPTIMAI_LIVE_TEST=1 OPTIMAI_API_KEY=<key> node test-mcp.mjs
 */

import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dir = dirname(fileURLToPath(import.meta.url));
const LIVE_TEST = process.env.OPTIMAI_LIVE_TEST === "1";
const API_KEY = process.env.OPTIMAI_API_KEY;
const SERVER_API_KEY = LIVE_TEST ? API_KEY : "sk_dummy_schema_only";

const PASS = "\x1b[32m✅ PASS\x1b[0m";
const FAIL = "\x1b[31m❌ FAIL\x1b[0m";
const INFO = "\x1b[36mℹ\x1b[0m";

let failures = 0;

function assert(label, condition, detail = "") {
  if (condition) {
    console.log(`${PASS}  ${label}`);
  } else {
    console.log(`${FAIL}  ${label}${detail ? " — " + detail : ""}`);
    failures++;
  }
}

async function runTests() {
  console.log(`\n${INFO} Starting optimai-search MCP smoke test`);
  console.log(`${INFO} Mode: ${LIVE_TEST ? "live backend" : "offline schema"}`);

  if (LIVE_TEST && !API_KEY) {
    console.error(
      `${FAIL}  OPTIMAI_LIVE_TEST=1 requires OPTIMAI_API_KEY to be set`
    );
    process.exit(1);
  }

  if (LIVE_TEST) {
    console.log(`${INFO} API key: set`);
    console.log(`${INFO} Live mode will create a real OptimAI search.\n`);
  } else {
    console.log(`${INFO} No live backend tools will be called.\n`);
  }

  const proc = spawn("node", [join(__dir, "dist/index.js")], {
    env: { ...process.env, OPTIMAI_API_KEY: SERVER_API_KEY },
    stdio: ["pipe", "pipe", "pipe"],
  });

  proc.stderr.on("data", (d) =>
    process.stderr.write(`  [stderr] ${d.toString()}`)
  );

  const rl = createInterface({ input: proc.stdout });
  const pending = new Map(); // id -> { resolve, reject }
  let msgId = 0;

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++msgId;
      pending.set(id, { resolve, reject });
      proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });

  rl.on("line", (line) => {
    if (!line.trim()) return;
    try {
      const msg = JSON.parse(line);
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    } catch {}
  });

  const timeout = setTimeout(() => {
    console.log(`${FAIL}  Global timeout hit`);
    proc.kill();
    process.exit(1);
  }, 60_000);

  // ── 1. Initialize ────────────────────────────────────────────────────────────
  console.log("── 1. Initialize ──────────────────────────");
  const initResult = await send("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "smoke-test", version: "1.0" },
  });

  assert("Server name is 'optimai-search'", initResult?.serverInfo?.name === "optimai-search");
  assert("Protocol version 2024-11-05", initResult?.protocolVersion === "2024-11-05");

  // ── 2. Tools list ────────────────────────────────────────────────────────────
  console.log("\n── 2. Tools/list ──────────────────────────");
  const toolsResult = await send("tools/list");
  const toolNames = (toolsResult?.tools ?? []).map((t) => t.name);
  const EXPECTED_TOOLS = [
    "optimai_start_search",
    "optimai_search",
    "optimai_get_search",
    "optimai_list_searches",
    "optimai_cancel_search",
  ];

  assert(`${EXPECTED_TOOLS.length} tools registered`, toolNames.length === EXPECTED_TOOLS.length, `got ${toolNames.length}`);
  for (const name of EXPECTED_TOOLS) {
    assert(`Tool '${name}' present`, toolNames.includes(name));
  }
  console.log(`${INFO}  Tools: ${toolNames.join(", ")}`);

  const toolsByName = new Map((toolsResult?.tools ?? []).map((t) => [t.name, t]));
  const searchSchema = toolsByName.get("optimai_search")?.inputSchema;
  const timeoutSchema = searchSchema?.properties?.timeout_seconds;
  assert("optimai_search default timeout is 45s", timeoutSchema?.default === 45);
  assert("optimai_search max timeout is 55s", timeoutSchema?.maximum === 55);

  const startTool = toolsByName.get("optimai_start_search");
  assert(
    "optimai_start_search description explains 60-90s completion",
    /60-90 seconds/.test(startTool?.description ?? "")
  );

  if (!LIVE_TEST) {
    console.log(`\n${INFO} Skipping live backend tool calls.`);
    clearTimeout(timeout);
    proc.kill();
    finish();
    return;
  }

  // ── 3. optimai_start_search ──────────────────────────────────────────────────
  console.log("\n── 3. optimai_start_search ────────────────");
  let startSearchOk = false;
  let searchId = null;
  try {
    const r = await send("tools/call", {
      name: "optimai_start_search",
      arguments: { query: "What is Ethereum?" },
    });
    const text = r?.content?.[0]?.text ?? "";
    console.log(`${INFO}  Response: ${text.slice(0, 200)}`);
    const idMatch = text.match(/Search ID:\*\*\s+([0-9a-f-]+)/i);
    if (idMatch) searchId = idMatch[1];
    startSearchOk = Boolean(searchId);
  } catch (e) {
    console.log(`${INFO}  Error thrown: ${e.message}`);
    startSearchOk = false;
  }
  assert("optimai_start_search returns a search ID", startSearchOk);

  // ── 4. optimai_list_searches ─────────────────────────────────────────────────
  console.log("\n── 4. optimai_list_searches ───────────────");
  let listOk = false;
  try {
    const r = await send("tools/call", {
      name: "optimai_list_searches",
      arguments: { limit: 5 },
    });
    const text = r?.content?.[0]?.text ?? "";
    console.log(`${INFO}  Response: ${text.slice(0, 200)}`);
    listOk = text.length > 0;
  } catch (e) {
    console.log(`${INFO}  Error thrown: ${e.message}`);
  }
  assert("optimai_list_searches returns non-empty response", listOk);

  // ── 5. optimai_get_search (only if we got an ID) ─────────────────────────────
  if (searchId) {
    console.log("\n── 5. optimai_get_search ──────────────────");
    let getOk = false;
    try {
      const r = await send("tools/call", {
        name: "optimai_get_search",
        arguments: { id: searchId },
      });
      const text = r?.content?.[0]?.text ?? "";
      console.log(`${INFO}  Response: ${text.slice(0, 200)}`);
      getOk = text.length > 0;
    } catch (e) {
      console.log(`${INFO}  Error thrown: ${e.message}`);
    }
    assert("optimai_get_search returns non-empty response", getOk);
  }

  // ── Done ─────────────────────────────────────────────────────────────────────
  clearTimeout(timeout);
  proc.kill();

  finish();
}

function finish() {
  console.log(`\n${"─".repeat(50)}`);
  if (failures === 0) {
    console.log(`\x1b[32m✅ All tests passed!\x1b[0m\n`);
    process.exit(0);
  } else {
    console.log(`\x1b[31m❌ ${failures} test(s) failed\x1b[0m\n`);
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
