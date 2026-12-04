import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import DocumentsView from "../features/documents/DocumentsView";
import { MAX_UPLOAD_BYTES } from "../config";
import { renderWithProviders } from "./render";
import { server } from "./server";

const documentsUrl = `${window.location.origin}/api/v1/documents`;
const ingestUrl = `${window.location.origin}/api/v1/ingest`;

function documentsHandler() {
  return http.get(documentsUrl, ({ request }) => {
    const url = new URL(request.url);
    return HttpResponse.json({
      items: [],
      total: 0,
      limit: Number(url.searchParams.get("limit")),
      offset: Number(url.searchParams.get("offset")),
    });
  });
}

async function openUpload(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  const triggers = await screen.findAllByRole("button", { name: "Upload" });
  const trigger = triggers[0];
  if (!trigger) throw new Error("Upload button is missing");
  await user.click(trigger);
}

describe("Documents view", () => {
  it("rejects unsupported extensions and files over 10 MB", async () => {
    const user = userEvent.setup({ applyAccept: false });
    server.use(documentsHandler());
    renderWithProviders(<DocumentsView />);
    await openUpload(user);
    const fileInput = screen.getByLabelText("Choose a PDF or TXT document");
    await user.upload(fileInput, new File(["image"], "image.png", { type: "image/png" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a PDF or TXT file.");

    await user.upload(fileInput, new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], "large.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("alert")).toHaveTextContent("File size must be 10 MB or less.");
  });

  it("uploads a document with the selected strategy and reports the result", async () => {
    const user = userEvent.setup();
    let receivedStrategy = "";
    let receivedFile = false;
    server.use(
      documentsHandler(),
      http.post(ingestUrl, async ({ request }) => {
        const form = await request.formData();
        const strategy = form.get("chunking_strategy");
        if (typeof strategy === "string") receivedStrategy = strategy;
        const file = form.get("file");
        receivedFile = file !== null;
        return HttpResponse.json({
          document_id: "5d7a5c01-17d5-45c8-bf39-6a8f2861f8cd",
          filename: "policy.txt",
          chunking_strategy: receivedStrategy,
          num_chunks: 3,
          num_characters: 142,
        }, { status: 201 });
      }),
    );
    renderWithProviders(<DocumentsView />);
    await openUpload(user);
    await user.upload(screen.getByLabelText("Choose a PDF or TXT document"), new File(["text"], "policy.txt", { type: "text/plain" }));
    await user.click(screen.getByRole("radio", { name: /sentence/i }));
    await user.click(screen.getByRole("button", { name: "Ingest" }));

    await screen.findByText("Ingested policy.txt, 3 chunks");
    expect(receivedStrategy).toBe("sentence");
    expect(receivedFile).toBe(true);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("shows a server error in the upload dialog", async () => {
    const user = userEvent.setup();
    server.use(
      documentsHandler(),
      http.post(ingestUrl, () =>
        HttpResponse.json({ error: { code: "empty_document", message: "The document contains no readable text." } }, { status: 422 }),
      ),
    );
    renderWithProviders(<DocumentsView />);
    await openUpload(user);
    await user.upload(screen.getByLabelText("Choose a PDF or TXT document"), new File([""], "empty.txt", { type: "text/plain" }));
    await user.click(screen.getByRole("button", { name: "Ingest" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The document contains no readable text.");
  });

  it("shows an empty state and a retry action after a list error", async () => {
    const user = userEvent.setup();
    server.use(http.get(documentsUrl, () => HttpResponse.json({ error: { code: "internal_error", message: "Unavailable" } }, { status: 500 })));
    renderWithProviders(<DocumentsView />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load documents.");
    server.use(documentsHandler());
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No documents yet.")).toBeInTheDocument();
  });
});
