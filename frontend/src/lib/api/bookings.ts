import { apiRequest } from "./client";
import { BookingListSchema } from "./schemas";

export function listBookings(limit: number, offset: number, email?: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (email) query.set("email", email);
  return apiRequest(`/api/v1/bookings?${query}`, BookingListSchema, { signal });
}
