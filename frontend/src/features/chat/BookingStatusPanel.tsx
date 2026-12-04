import { Check, Circle } from "lucide-react";
import { Link } from "react-router-dom";

import type { BookingStatus } from "../../lib/api/schemas";

const fields = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "date", label: "Date" },
  { key: "time", label: "Time" },
] as const;

export function BookingStatusPanel({ booking }: { booking: BookingStatus }) {
  if (booking.status === "none") return null;
  if (booking.status === "confirmed") {
    const reference = booking.booking_id?.slice(0, 8) ?? "confirmed";
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-success/30 bg-success/10 px-3 py-2 text-small text-text">
        <span>Interview confirmed · <span className="font-mono">{reference}</span></span>
        <Link to="/bookings" className="text-accent underline underline-offset-2">View bookings</Link>
      </div>
    );
  }
  return (
    <div role="status" aria-label="Booking details collected" className="flex flex-wrap gap-x-5 gap-y-2 rounded-control border border-border bg-bg-subtle px-3 py-2">
      {fields.map((field) => {
        const collected = !booking.missing_fields.includes(field.key);
        const Icon = collected ? Check : Circle;
        return (
          <span key={field.key} className={`inline-flex items-center gap-2 text-small ${collected ? "text-text" : "text-text-muted"}`}>
            <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
            {field.label}
          </span>
        );
      })}
    </div>
  );
}
