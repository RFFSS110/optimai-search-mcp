// Environment-based configuration for the MCP server.
// Fail fast at startup if required vars are missing.

export interface Config {
  apiKey: string;
  baseUrl: string;
}

const OPTIMAI_API_BASE_URL = "https://api-onchain.optimai.network";

export function loadConfig(): Config {
  const apiKey = process.env.OPTIMAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing required env var: OPTIMAI_API_KEY\n" +
        "Set it to your OptimAI External API key (X-API-Key)."
    );
  }

  return { apiKey, baseUrl: OPTIMAI_API_BASE_URL };
}
