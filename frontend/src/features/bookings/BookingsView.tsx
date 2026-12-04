import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { PAGE_SIZE } from "../../config";
import { listBookings } from "../../lib/api/bookings";
import { useDebounce } from "../../hooks/useDebounce";
import { PageHeader } from "../../components/layout/PageHeader";
import { EmptyState } from "../../components/ui/empty-state";
import { InlineError } from "../../components/ui/inline-error";
import { Input } from "../../components/ui/input";
import { BookingsTable, BookingsTableSkeleton } from "./BookingsTable";

export default function BookingsView() {
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const bookings = useQuery({
    queryKey: ["bookings", offset, debouncedSearch],
    queryFn: ({ signal }) => listBookings(PAGE_SIZE, offset, debouncedSearch || undefined, signal),
  });

  const searchControl = (
    <label className="relative w-full max-w-xs">
      <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden="true" />
      <Input
        type="search"
        aria-label="Filter bookings by email"
        placeholder="Search by email"
        value={search}
        onChange={(event) => { setSearch(event.currentTarget.value); setOffset(0); }}
        className="pl-9"
      />
    </label>
  );

  return (
    <section aria-labelledby="page-title" className="[--content-width:1040px]">
      <PageHeader title="Bookings" action={searchControl} />
      {bookings.isPending ? <BookingsTableSkeleton /> : null}
      {bookings.isError ? <InlineError message="Could not load bookings." onRetry={() => { void bookings.refetch(); }} /> : null}
      {bookings.isSuccess && bookings.data.total === 0 ? <EmptyState message="No bookings found." /> : null}
      {bookings.isSuccess && bookings.data.total > 0 ? (
        <BookingsTable
          items={bookings.data.items}
          total={bookings.data.total}
          offset={offset}
          limit={PAGE_SIZE}
          onPageChange={setOffset}
        />
      ) : null}
    </section>
  );
}
