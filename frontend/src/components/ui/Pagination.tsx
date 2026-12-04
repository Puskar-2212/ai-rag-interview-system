import { Button } from "./button";

export interface PaginationProps {
  offset: number;
  limit: number;
  total: number;
  onPageChange: (offset: number) => void;
}

export function Pagination({ offset, limit, total, onPageChange }: PaginationProps) {
  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + limit, total);
  return (
    <nav aria-label="Table pages" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <span className="text-small text-text-muted">Showing {from} to {to} of {total}</span>
      <div className="flex gap-2">
        <Button variant="secondary" size="compact" onClick={() => { onPageChange(Math.max(0, offset - limit)); }} disabled={offset === 0}>
          Previous
        </Button>
        <Button variant="secondary" size="compact" onClick={() => { onPageChange(offset + limit); }} disabled={offset + limit >= total}>
          Next
        </Button>
      </div>
    </nav>
  );
}
