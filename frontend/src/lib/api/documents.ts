import { apiRequest } from "./client";
import { DocumentListSchema, IngestResponseSchema, type ChunkingStrategy } from "./schemas";

export function listDocuments(limit: number, offset: number, signal?: AbortSignal) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return apiRequest(`/api/v1/documents?${query}`, DocumentListSchema, { signal });
}

export function ingestDocument(file: File, strategy: ChunkingStrategy, signal?: AbortSignal) {
  const form = new FormData();
  form.set("file", file);
  form.set("chunking_strategy", strategy);
  return apiRequest("/api/v1/ingest", IngestResponseSchema, { method: "POST", body: form, signal });
}
