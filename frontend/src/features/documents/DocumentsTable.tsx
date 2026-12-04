import { formatBytes, formatRelativeTime } from "../../lib/format";
import type { Document } from "../../lib/api/schemas";
import { Badge } from "../../components/ui/badge";
import { Pagination } from "../../components/ui/Pagination";
import { Skeleton } from "../../components/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../components/ui/tooltip";

export interface DocumentsTableProps {
  items: Document[];
  total: number;
  offset: number;
  limit: number;
  onPageChange: (offset: number) => void;
}

function IngestedAt({ value }: { value: string }) {
  const absolute = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  return (
    <Tooltip>
      <TooltipTrigger asChild><time dateTime={value} tabIndex={0} className="cursor-default whitespace-nowrap">{formatRelativeTime(value)}</time></TooltipTrigger>
      <TooltipContent>{absolute}</TooltipContent>
    </Tooltip>
  );
}

export function DocumentsTable({ items, total, offset, limit, onPageChange }: DocumentsTableProps) {
  return (
    <>
      <Table>
        <TableCaption>Ingested documents</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Filename</TableHead>
            <TableHead>Strategy</TableHead>
            <TableHead className="text-right">Chunks</TableHead>
            <TableHead className="text-right">Characters</TableHead>
            <TableHead>Ingested</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((document) => (
            <TableRow key={document.id}>
              <TableCell>
                <span className="block max-w-[28ch] truncate font-medium" title={document.filename}>{document.filename}</span>
                <span className="text-caption text-text-muted">{formatBytes(document.file_size_bytes)}</span>
              </TableCell>
              <TableCell><Badge>{document.chunking_strategy === "fixed" ? "Fixed size" : "Sentence"}</Badge></TableCell>
              <TableCell className="text-right tabular-nums">{document.num_chunks.toLocaleString()}</TableCell>
              <TableCell className="text-right tabular-nums">{document.num_characters.toLocaleString()}</TableCell>
              <TableCell><IngestedAt value={document.created_at} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Pagination offset={offset} limit={limit} total={total} onPageChange={onPageChange} />
    </>
  );
}

export function DocumentsTableSkeleton() {
  return (
    <Table aria-label="Loading documents">
      <TableCaption>Loading documents</TableCaption>
      <TableHeader><TableRow><TableHead>Filename</TableHead><TableHead>Strategy</TableHead><TableHead>Chunks</TableHead><TableHead>Characters</TableHead><TableHead>Ingested</TableHead></TableRow></TableHeader>
      <TableBody>
        {Array.from({ length: 5 }, (_, index) => (
          <TableRow key={index}>
            <TableCell><Skeleton className="h-4 w-36" /></TableCell>
            <TableCell><Skeleton className="h-4 w-20" /></TableCell>
            <TableCell><Skeleton className="h-4 w-12" /></TableCell>
            <TableCell><Skeleton className="h-4 w-16" /></TableCell>
            <TableCell><Skeleton className="h-4 w-24" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
