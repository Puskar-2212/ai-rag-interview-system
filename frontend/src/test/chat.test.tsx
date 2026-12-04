import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import ChatView from "../features/chat/ChatView";
import type { ChatResponse } from "../lib/api/schemas";
import { renderWithProviders } from "./render";
import { server } from "./server";

const chatUrl = `${window.location.origin}/api/v1/chat`;
const documentsUrl = `${window.location.origin}/api/v1/documents`;

function chatResponse(overrides: Partial<ChatResponse> = {}): ChatResponse {
  return {
    session_id: "chat-session",
    answer: "The answer is in the handbook.",
    sources: [],
    booking: { status: "none", missing_fields: [], booking_id: null },
    ...overrides,
  };
}

function documentsHandler() {
  return http.get(documentsUrl, () => HttpResponse.json({ items: [], total: 1, limit: 1, offset: 0 }));
}

describe("Chat view", () => {
  it("uses Enter to send and Shift+Enter to add a line", async () => {
    const user = userEvent.setup();
    const messages: string[] = [];
    server.use(
      documentsHandler(),
      http.post(chatUrl, async ({ request }) => {
        const payload: unknown = await request.json();
        if (typeof payload === "object" && payload !== null && "message" in payload && typeof payload.message === "string") {
          messages.push(payload.message);
        }
        return HttpResponse.json(chatResponse());
      }),
    );
    renderWithProviders(<ChatView />);
    const input = await screen.findByRole("textbox", { name: "Message" });
    await user.type(input, "First line");
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    await user.type(input, "Second line");
    expect(input).toHaveValue("First line\nSecond line");
    expect(messages).toHaveLength(0);
    await user.keyboard("{Enter}");
    expect(await screen.findByText("The answer is in the handbook.")).toBeInTheDocument();
    expect(messages).toEqual(["First line\nSecond line"]);
  });

  it("opens and highlights a source when a citation is selected", async () => {
    const user = userEvent.setup();
    server.use(
      documentsHandler(),
      http.post(chatUrl, () => HttpResponse.json(chatResponse({
        answer: "The policy is documented here [1].",
        sources: [{ document_id: "doc-1", filename: "handbook.txt", chunk_index: 2, score: 0.87 }],
      }))),
    );
    renderWithProviders(<ChatView />);
    const input = await screen.findByRole("textbox", { name: "Message" });
    await user.type(input, "What is the policy?");
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("button", { name: "Go to source 1" }));
    expect(await screen.findByText("handbook.txt")).toBeInTheDocument();
    expect(screen.getByText("Chunk 3")).toBeInTheDocument();
    expect(screen.getByText("87%")).toBeInTheDocument();
  });

  it("shows collecting and confirmed booking states and clears confirmation on the next user message", async () => {
    const user = userEvent.setup();
    let turn = 0;
    server.use(
      documentsHandler(),
      http.post(chatUrl, () => {
        turn += 1;
        if (turn === 1) {
          return HttpResponse.json(chatResponse({
            answer: "Please provide the interview date and time.",
            booking: { status: "collecting", missing_fields: ["date", "time"], booking_id: null },
          }));
        }
        if (turn === 2) {
          return HttpResponse.json(chatResponse({
            answer: "Your interview is confirmed.",
            booking: { status: "confirmed", missing_fields: [], booking_id: "5d7a5c01-17d5-45c8-bf39-6a8f2861f8cd" },
          }));
        }
        return HttpResponse.json(chatResponse({ answer: "How else can I help?" }));
      }),
    );
    renderWithProviders(<ChatView />);
    const input = await screen.findByRole("textbox", { name: "Message" });
    await user.type(input, "I would like to book an interview");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("status", { name: "Booking details collected" })).toBeInTheDocument();
    expect(screen.getByText("Date")).toBeInTheDocument();
    expect(screen.getByText("Time")).toBeInTheDocument();

    await user.type(input, "My date and time are available");
    await user.keyboard("{Enter}");
    expect(await screen.findByText(/Interview confirmed/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View bookings" })).toHaveAttribute("href", "/bookings");

    await user.type(input, "Thanks");
    await user.keyboard("{Enter}");
    await screen.findByText("How else can I help?");
    await waitFor(() => expect(screen.queryByText(/Interview confirmed/)).not.toBeInTheDocument());
  });

  it("shows a failed-send error and retries the same message", async () => {
    const user = userEvent.setup();
    let requestCount = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      documentsHandler(),
      http.post(chatUrl, () => {
        requestCount += 1;
        if (requestCount === 1) {
          return HttpResponse.json({ error: { code: "llm_error", message: "The assistant is temporarily unavailable." } }, { status: 502 });
        }
        return HttpResponse.json(chatResponse({ answer: "Retry succeeded." }));
      }),
    );
    renderWithProviders(<ChatView />);
    const input = await screen.findByRole("textbox", { name: "Message" });
    await user.type(input, "Try this question");
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("The assistant is temporarily unavailable.");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Retry succeeded.")).toBeInTheDocument();
    expect(requestCount).toBe(2);
  });
});
