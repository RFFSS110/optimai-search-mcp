// TypeScript types mirroring the OptimAI External Search API response shapes.

export type SearchStatus =
  | "pending"
  | "planning"
  | "searching"
  | "processing"
  | "aggregating"
  | "completed"
  | "failed"
  | "cancelled";

export interface SearchCitation {
  id: number;
  url: string;
  title?: string | null;
  snippet?: string | null;
  domain?: string;
  published_date?: string | null;
}

export interface SearchProgress {
  stage: string;
  percent?: number;
  current_step?: string;
  sources_found?: number;
  sources_analyzed?: number;
  sources_relevant?: number;
}

export interface SearchResult {
  answer: string;
  summary?: string;
  citations: SearchCitation[];
  related_questions?: string[];
  sources_found?: number;
  sources_analyzed?: number;
  sources_relevant?: number;
  search_queries_used?: string[];
}

export interface CreateSearchResponse {
  id: string;
  status: SearchStatus;
  query: string;
}

export interface SearchRecord {
  id: string;
  status: SearchStatus;
  query: string;
  progress?: SearchProgress;
  result?: SearchResult;
  error?: { code: string; message: string };
}

export interface SearchListItem {
  id: string;
  status: SearchStatus;
  query: string;
  created_at: string;
  completed_at: string | null;
  credits_charged?: string;
}

export interface SearchListResponse {
  data: SearchListItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

export interface ApiError {
  error: { code: string; message: string; details?: unknown };
  request_id?: string;
}

export const TERMINAL_STATUSES = new Set<SearchStatus>([
  "completed",
  "failed",
  "cancelled",
]);
