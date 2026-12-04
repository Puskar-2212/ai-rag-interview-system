import { apiRequest } from "./client";
import { HealthSchema } from "./schemas";

export function getHealth(signal?: AbortSignal) {
  return apiRequest("/health", HealthSchema, { signal });
}
