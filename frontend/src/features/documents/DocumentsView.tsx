import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PAGE_SIZE } from "../../config";
import { listDocuments } from "../../lib/api/documents";
import { PageHeader } from "../../components/layout/PageHeader";
import { EmptyState } from "../../components/ui/empty-state";
import { InlineError } from "../../components/ui/inline-error";
import { DocumentsTable, DocumentsTableSkeleton } from "./DocumentsTable";
import { UploadDialog } from "./UploadDialog";

export default function DocumentsView() {
  const [offset, setOffset] = useState(0);
  const documents = useQuery({
    queryKey: ["documents", offset],
    queryFn: ({ signal }) => listDocuments(PAGE_SIZE, offset, signal),
  });

  return (
    <section aria-labelledby="page-title" className="[--content-width:1040px]">
      <PageHeader title="Documents" action={<UploadDialog />} />
      {documents.isPending ? <DocumentsTableSkeleton /> : null}
      {documents.isError ? <InlineError message="Could not load documents." onRetry={() => { void documents.refetch(); }} /> : null}
      {documents.isSuccess && documents.data.total === 0 ? (
        <EmptyState message="No documents yet." action={<UploadDialog />} />
      ) : null}
      {documents.isSuccess && documents.data.total > 0 ? (
        <DocumentsTable
          items={documents.data.items}
          total={documents.data.total}
          offset={offset}
          limit={PAGE_SIZE}
          onPageChange={setOffset}
        />
      ) : null}
    </section>
  );
}
