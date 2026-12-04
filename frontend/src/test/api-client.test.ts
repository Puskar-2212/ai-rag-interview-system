import { describe, expect, it, vi } from "vitest";

import { apiRequest } from "../lib/api/client";
import type { ApiError } from "../lib/api/client";
import { ChatResponseSchema } from "../lib/api/schemas";

describe("apiRequest", () => {
  it("normalizes the shared API error envelope", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "unsupported_file_type", message: "Choose a PDF or TXT file." } }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    ));

    await expect(apiRequest("/api/v1/chat", ChatResponseSchema)).rejects.toMatchObject({
      name: "ApiError",
      code: "unsupported_file_type",
      status: 400,
      message: "Choose a PDF or TXT file.",
    } satisfies Partial<ApiError>);
  });

  it("rejects a successful response that fails runtime validation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ answer: "missing required fields" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ));

    await expect(apiRequest("/api/v1/chat", ChatResponseSchema)).rejects.toMatchObject({
      code: "invalid_response",
      status: 200,
    });
  });
});
