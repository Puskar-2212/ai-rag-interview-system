import { useState, type DragEvent, type ChangeEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileText, UploadCloud, X } from "lucide-react";

import { MAX_UPLOAD_BYTES } from "../../config";
import { ingestDocument } from "../../lib/api/documents";
import type { ChunkingStrategy } from "../../lib/api/schemas";
import { ApiError } from "../../lib/api/client";
import { formatBytes } from "../../lib/format";
import { useToast } from "../../components/ui/toast-context";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../../components/ui/dialog";
import { IconButton } from "../../components/ui/icon-button";
import { InlineError } from "../../components/ui/inline-error";
import { SegmentedControl } from "../../components/ui/segmented-control";
import { Spinner } from "../../components/ui/spinner";

export function UploadDialog() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [strategy, setStrategy] = useState<ChunkingStrategy>("fixed");
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ selectedFile, selectedStrategy }: { selectedFile: File; selectedStrategy: ChunkingStrategy }) =>
      ingestDocument(selectedFile, selectedStrategy),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast({ title: `Ingested ${result.filename}, ${String(result.num_chunks)} chunks` });
      setOpen(false);
      setFile(null);
      setValidationMessage(null);
    },
  });

  const acceptFile = (candidate: File | undefined): void => {
    if (!candidate) return;
    const extension = candidate.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "txt") {
      setFile(null);
      setValidationMessage("Choose a PDF or TXT file.");
      return;
    }
    if (candidate.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      setValidationMessage("File size must be 10 MB or less.");
      return;
    }
    setFile(candidate);
    setValidationMessage(null);
    mutation.reset();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    acceptFile(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>): void => {
    event.preventDefault();
    acceptFile(event.dataTransfer.files[0]);
  };

  const handleOpenChange = (nextOpen: boolean): void => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      setFile(null);
      setValidationMessage(null);
      mutation.reset();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="primary" size="primary"><UploadCloud size={16} strokeWidth={1.5} aria-hidden="true" />Upload</Button>
      </DialogTrigger>
      <DialogContent onInteractOutside={(event) => { if (mutation.isPending) event.preventDefault(); }}>
        <DialogTitle className="mb-1 text-section font-semibold">Upload document</DialogTitle>
        <DialogDescription className="mb-6 text-small text-text-muted">PDF or TXT, up to 10 MB.</DialogDescription>

        <label
          className="grid min-h-32 cursor-pointer place-items-center rounded-card border border-dashed border-border-strong bg-bg-subtle p-5 text-center hover:bg-bg-muted focus-within:outline-none focus-within:ring-2 focus-within:ring-[var(--focus-ring)]"
          onDragOver={(event) => { event.preventDefault(); }}
          onDrop={handleDrop}
        >
          <input type="file" accept=".pdf,.txt,application/pdf,text/plain" onChange={handleFileChange} className="sr-only" aria-label="Choose a PDF or TXT document" />
          <span className="grid justify-items-center gap-2 text-small text-text-muted">
            <UploadCloud size={20} strokeWidth={1.5} aria-hidden="true" />
            <span>Choose a file or drop it here</span>
          </span>
        </label>

        {validationMessage ? <p className="mt-3 text-small text-danger" role="alert">{validationMessage}</p> : null}
        {file ? (
          <div className="mt-3 flex items-center gap-3 rounded-card border border-border bg-bg p-3">
            <FileText size={18} strokeWidth={1.5} className="text-text-muted" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-small">{file.name}<span className="ml-2 text-text-muted">{formatBytes(file.size)}</span></span>
            <IconButton label="Remove selected file" icon={<X size={16} strokeWidth={1.5} />} onClick={() => { setFile(null); mutation.reset(); }} />
          </div>
        ) : null}

        <fieldset className="mt-6 grid gap-2">
          <legend className="mb-2 text-small font-medium">Chunking strategy</legend>
          <SegmentedControl
            aria-label="Chunking strategy"
            value={strategy}
            onValueChange={(value) => { if (value === "fixed" || value === "sentence") setStrategy(value); }}
            options={[
              { value: "fixed", label: "Fixed size", description: "Uniform character windows with overlap" },
              { value: "sentence", label: "Sentence", description: "Groups whole sentences up to a size limit" },
            ]}
          />
        </fieldset>

        {mutation.isError ? (
          <div className="mt-4">
            <InlineError message={mutation.error instanceof ApiError ? mutation.error.message : "Could not ingest this document."} onRetry={() => { if (file) mutation.mutate({ selectedFile: file, selectedStrategy: strategy }); }} />
          </div>
        ) : null}

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => { handleOpenChange(false); }} disabled={mutation.isPending}>Cancel</Button>
          <Button
            variant="primary"
            size="primary"
            disabled={!file || mutation.isPending}
            onClick={() => { if (file) mutation.mutate({ selectedFile: file, selectedStrategy: strategy }); }}
          >
            {mutation.isPending ? <Spinner label="Ingesting" /> : "Ingest"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
