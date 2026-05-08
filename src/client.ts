// Thin HTTP client wrapping the OptimAI External Search API.
// All network calls are centralised here to make future streaming easy to add.

import type { Config } from "./config.js";
import type {
  CreateSearchResponse,
  SearchRecord,
  SearchListResponse,
} from "./types.js";

export class OptimAIClient {
  private readonly headers: Record<string, string>;
  private readonly base: string;

  constructor(config: Config) {
    this.base = `${config.baseUrl}/external/v1`;
    this.headers = {
      "Content-Type": "application/json",
      "X-API-Key": config.apiKey,
    };
  }

  /** POST /external/v1/search — create a search, returns { id } */
  async createSearch(
    query: string,
    options?: { timeout_seconds?: number }
  ): Promise<CreateSearchResponse> {
    const res = await fetch(`${this.base}/search`, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({ query, options }),
    });
    await assertOk(res);
    const data = (await res.json()) as CreateSearchResponse;
    return data;
  }

  /** GET /external/v1/search/:id — get status + result */
  async getSearch(id: string): Promise<SearchRecord> {
    const res = await fetch(`${this.base}/search/${id}`, {
      headers: this.headers,
    });
    await assertOk(res);
    return (await res.json()) as SearchRecord;
  }

  /** GET /external/v1/search — list searches */
  async listSearches(params: {
    limit?: number;
    offset?: number;
    status?: string;
    created_after?: string;
    created_before?: string;
  }): Promise<SearchListResponse> {
    const qs = new URLSearchParams();
    if (params.limit != null) qs.set("limit", String(params.limit));
    if (params.offset != null) qs.set("offset", String(params.offset));
    if (params.status) qs.set("status", params.status);
    if (params.created_after) qs.set("created_after", params.created_after);
    if (params.created_before) qs.set("created_before", params.created_before);

    const url = `${this.base}/search${qs.size ? `?${qs}` : ""}`;
    const res = await fetch(url, { headers: this.headers });
    await assertOk(res);
    return (await res.json()) as SearchListResponse;
  }

  /** DELETE /external/v1/search/:id — cancel a search */
  async cancelSearch(
    id: string
  ): Promise<{ id: string; status: string; cancelled_at: string }> {
    // Omit Content-Type — DELETE has no body; some servers reject body-less
    // requests that carry a Content-Type header.
    const { "Content-Type": _ct, ...headersNoContentType } = this.headers;
    const res = await fetch(`${this.base}/search/${id}`, {
      method: "DELETE",
      headers: headersNoContentType,
    });
    await assertOk(res);
    return (await res.json()) as {
      id: string;
      status: string;
      cancelled_at: string;
    };
  }

  // TODO: streamSearch(id: string): AsyncIterable<ExternalSearchEvent>
  // Wire up SSE via EventSource or raw fetch stream for real-time progress.
}

async function assertOk(res: Response): Promise<void> {
  if (res.ok) return;
  let body = "";
  try {
    const json = (await res.json()) as { error?: { message?: string } };
    body = json?.error?.message ?? JSON.stringify(json);
  } catch {
    body = await res.text().catch(() => "");
  }
  throw new Error(`OptimAI API error ${res.status}: ${body}`);
}
