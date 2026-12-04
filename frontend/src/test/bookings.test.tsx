import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import BookingsView from "../features/bookings/BookingsView";
import { renderWithProviders } from "./render";
import { server } from "./server";

const bookingsUrl = `${window.location.origin}/api/v1/bookings`;
const bookingId = "5d7a5c01-17d5-45c8-bf39-6a8f2861f8cd";

function bookingList(items: ReturnType<typeof bookingItem>[], total: number, limit: number, offset: number) {
  return { items, total, limit, offset };
}

function bookingItem(id = bookingId) {
  return {
    id,
    session_id: "session-1",
    name: "Riley Morgan",
    email: "riley@example.test",
    interview_date: "2027-02-18",
    interview_time: "14:30:00",
    created_at: "2026-12-01T08:30:00Z",
  };
}

describe("Bookings view", () => {
  it("filters by email after the debounce interval", async () => {
    const user = userEvent.setup();
    const requestedEmails: string[] = [];
    server.use(
      http.get(bookingsUrl, ({ request }) => {
        const url = new URL(request.url);
        const email = url.searchParams.get("email") ?? "";
        requestedEmails.push(email);
        const matches = !email || bookingItem().email.includes(email);
        return HttpResponse.json(bookingList(matches ? [bookingItem()] : [], matches ? 1 : 0, 20, 0));
      }),
    );
    renderWithProviders(<BookingsView />);
    expect(await screen.findByText("riley@example.test")).toBeInTheDocument();
    const input = screen.getByRole("searchbox", { name: "Filter bookings by email" });
    await user.type(input, "riley@example.test");
    await waitFor(() => { expect(requestedEmails).toContain("riley@example.test"); }, { timeout: 2000 });
    expect(screen.getByText("Riley Morgan")).toBeInTheDocument();
  });

  it("paginates through stored bookings", async () => {
    const user = userEvent.setup();
    const offsets: number[] = [];
    server.use(
      http.get(bookingsUrl, ({ request }) => {
        const url = new URL(request.url);
        const offset = Number(url.searchParams.get("offset"));
        const limit = Number(url.searchParams.get("limit"));
        offsets.push(offset);
        return HttpResponse.json(bookingList([bookingItem()], 21, limit, offset));
      }),
    );
    renderWithProviders(<BookingsView />);
    expect(await screen.findByText("Riley Morgan")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => { expect(offsets).toContain(20); });
  });

  it("copies a booking reference and confirms the copy", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    server.use(http.get(bookingsUrl, () => HttpResponse.json(bookingList([bookingItem()], 1, 20, 0))));
    renderWithProviders(<BookingsView />);
    expect(await screen.findByText("Riley Morgan")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy booking reference" }));
    await waitFor(() => { expect(writeText).toHaveBeenCalledWith(bookingId); });
  });

  it("shows the empty state when there are no bookings", async () => {
    server.use(http.get(bookingsUrl, () => HttpResponse.json(bookingList([], 0, 20, 0))));
    renderWithProviders(<BookingsView />);
    expect(await screen.findByText("No bookings found.")).toBeInTheDocument();
  });

  it("shows a retry action after a list failure", async () => {
    const user = userEvent.setup();
    server.use(http.get(bookingsUrl, () => HttpResponse.json({ error: { code: "internal_error", message: "Unavailable" } }, { status: 500 })));
    renderWithProviders(<BookingsView />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load bookings.");
    server.use(http.get(bookingsUrl, () => HttpResponse.json(bookingList([], 0, 20, 0))));
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No bookings found.")).toBeInTheDocument();
  });
});
