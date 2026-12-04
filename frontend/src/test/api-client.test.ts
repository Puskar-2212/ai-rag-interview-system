import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { apiRequest } from "../lib/api/client";
import type { ApiError } from "../lib/api/client";
import { ChatResponseSchema } from "../lib/api/schemas";
import { server } from "./server";

describe("apiRequest", () => {
  it("normalizes the shared API error envelope", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.post("*/api/v1/chat", () =>
        HttpResponse.json({ error: { code: "unsupported_file_type", message: "Choose a PDF or TXT file." } }, { status: 400 }),
      ),
    );

    await expect(apiRequest("/api/v1/chat", ChatResponseSchema, { method: "POST" })).rejects.toMatchObject({
      name: "ApiError",
      code: "unsupported_file_type",
      status: 400,
      message: "Choose a PDF or TXT file.",
    } satisfies Partial<ApiError>);
  });

  it("rejects a successful response that fails runtime validation", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.post("*/api/v1/chat", () =>
        HttpResponse.json({ answer: "missing required fields" }),
      ),
    );

    await expect(apiRequest("/api/v1/chat", ChatResponseSchema, { method: "POST" })).rejects.toMatchObject({
      code: "invalid_response",
      status: 200,
    });
  });
});
