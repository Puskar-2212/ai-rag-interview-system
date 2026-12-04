import { useEffect, useRef, useState } from "react";
import { Copy, Check } from "lucide-react";

import type { Booking } from "../../lib/api/schemas";
import { formatDate, formatRelativeTime, formatTime } from "../../lib/format";
import { IconButton } from "../../components/ui/icon-button";
import { Pagination } from "../../components/ui/Pagination";
import { Skeleton } from "../../components/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../components/ui/tooltip";

export interface BookingsTableProps {
  items: Booking[];
  total: number;
  offset: number;
  limit: number;
  onPageChange: (offset: number) => void;
}

function BookingReference({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | undefined>(undefined);
  const reference = id.slice(0, 8);

  useEffect(() => () => {
    if (timeoutRef.current !== undefined) window.clearTimeout(timeoutRef.current);
  }, []);

  const copyReference = async (): Promise<void> => {
    if (typeof navigator.clipboard === "undefined") return;
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      if (timeoutRef.current !== undefined) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => { setCopied(false); }, 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-1 font-mono text-small">
      {reference}
      <IconButton
        label={copied ? "Reference copied" : "Copy booking reference"}
        icon={copied ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />}
        onClick={() => { void copyReference(); }}
        className="h-7 w-7"
      />
    </span>
  );
}

function CreatedAt({ value }: { value: string }) {
  const absolute = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  return (
    <Tooltip>
      <TooltipTrigger asChild><time dateTime={value} tabIndex={0} className="cursor-default whitespace-nowrap">{formatRelativeTime(value)}</time></TooltipTrigger>
      <TooltipContent>{absolute}</TooltipContent>
    </Tooltip>
  );
}

export function BookingsTable({ items, total, offset, limit, onPageChange }: BookingsTableProps) {
  return (
    <>
      <Table>
        <TableCaption>Confirmed interview bookings</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>Reference</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((booking) => (
            <TableRow key={booking.id}>
              <TableCell className="font-medium">{booking.name}</TableCell>
              <TableCell><a className="text-accent underline-offset-2 hover:underline" href={`mailto:${booking.email}`}>{booking.email}</a></TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">{formatDate(booking.interview_date)}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">{formatTime(booking.interview_time)}</TableCell>
              <TableCell><BookingReference id={booking.id} /></TableCell>
              <TableCell><CreatedAt value={booking.created_at} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Pagination offset={offset} limit={limit} total={total} onPageChange={onPageChange} />
    </>
  );
}

export function BookingsTableSkeleton() {
  return (
    <Table aria-label="Loading bookings">
      <TableCaption>Loading bookings</TableCaption>
      <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Reference</TableHead><TableHead>Created</TableHead></TableRow></TableHeader>
      <TableBody>
        {Array.from({ length: 5 }, (_, index) => (
          <TableRow key={index}>
            <TableCell><Skeleton className="h-4 w-24" /></TableCell>
            <TableCell><Skeleton className="h-4 w-32" /></TableCell>
            <TableCell><Skeleton className="h-4 w-20" /></TableCell>
            <TableCell><Skeleton className="h-4 w-16" /></TableCell>
            <TableCell><Skeleton className="h-4 w-16" /></TableCell>
            <TableCell><Skeleton className="h-4 w-20" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
