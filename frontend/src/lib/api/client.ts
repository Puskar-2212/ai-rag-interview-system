import { z } from "zod";

export interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

function requestUrl(path: string): string {
  const origin = apiBaseUrl ? new URL(apiBaseUrl).origin : window.location.origin;
  return new URL(path, origin).href;
}

function responseError(payload: unknown, status: number): ApiError {
  const parsed = z.object({ error: z.object({ code: z.string(), message: z.string() }) }).safeParse(payload);
  if (parsed.success) {
    console.error("API request failed", { code: parsed.data.error.code, status });
    return new ApiError(parsed.data.error.message, parsed.data.error.code, status);
  }
  return new ApiError("The server returned an unexpected response.", "invalid_error_response", status);
}

export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Request-ID", crypto.randomUUID());
  const response = await fetch(requestUrl(path), {
    ...init,
    headers,
  });
  if (!response.ok) {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw responseError(payload, response.status);
  }
  const payload: unknown = await response.json();
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    console.error("API response did not match its schema", { path, issues: parsed.error.issues });
    throw new ApiError("The server returned data in an unexpected format.", "invalid_response", response.status);
  }
  return parsed.data;
}

export async function apiRequestVoid(path: string, init: RequestInit = {}): Promise<void> {
  const headers = new Headers(init.headers);
  headers.set("X-Request-ID", crypto.randomUUID());
  const response = await fetch(requestUrl(path), {
    ...init,
    headers,
  });
  if (response.ok) return;
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  throw responseError(payload, response.status);
}
