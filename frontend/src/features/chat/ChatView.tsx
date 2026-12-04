import { useQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

import { listDocuments } from "../../lib/api/documents";
import { Button } from "../../components/ui/button";
import { EmptyState } from "../../components/ui/empty-state";
import { InlineError } from "../../components/ui/inline-error";
import { PageHeader } from "../../components/layout/PageHeader";
import { useStickToBottom } from "../../hooks/useStickToBottom";
import { useChat } from "../../hooks/useChat";
import { BookingStatusPanel } from "./BookingStatusPanel";
import { ChatComposer } from "./ChatComposer";
import { Message, TypingIndicator } from "./Message";

export default function ChatView() {
  const {
    messages,
    draft,
    setDraft,
    booking,
    failedMessage,
    isSending,
    isClearing,
    sendMessage,
    startNewConversation,
    retryFailedMessage,
  } = useChat();
  const documentCount = useQuery({
    queryKey: ["documents", "chat-empty-state"],
    queryFn: ({ signal }) => listDocuments(1, 0, signal),
    staleTime: 30_000,
  });
  const { containerRef, showJump, scrollToBottom, handleScroll } = useStickToBottom(messages.length);
  const handleSend = (message: string): void => {
    if (message.trim()) scrollToBottom(true);
    void sendMessage(message);
  };

  const emptyContent = documentCount.isSuccess && documentCount.data.total === 0 ? (
    <EmptyState
      message="No documents ingested yet."
      action={<Link to="/documents" className="inline-flex h-9 items-center rounded-control bg-accent px-4 text-small font-medium text-accent-text hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">Upload a document</Link>}
    />
  ) : (
    <p className="max-w-[48ch] text-center text-small text-text-muted">Ask a question about your documents, or request an interview booking.</p>
  );

  return (
    <section aria-labelledby="page-title" className="chat-page mx-auto flex h-[calc(100dvh-8rem)] min-h-[420px] max-w-chat flex-col">
      <PageHeader
        title="Chat"
        action={
          <Button variant="ghost" size="compact" onClick={() => { void startNewConversation(); }} disabled={isSending || isClearing}>
            <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
            New conversation
          </Button>
        }
      />
      {failedMessage?.id === "new-conversation" ? (
        <div className="mb-3"><InlineError message={failedMessage.message} onRetry={() => { void startNewConversation(); }} /></div>
      ) : null}
      <div ref={containerRef} onScroll={handleScroll} className="chat-thread relative flex-1 overflow-y-auto overscroll-contain py-4" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions text">
        {messages.length === 0 ? <div className="grid min-h-full place-items-center px-4">{emptyContent}</div> : (
          <div className="grid gap-6 px-1">
            <AnimatePresence initial={false}>
              {messages.map((message) => (
                <Message
                  key={message.id}
                  message={message}
                  failed={failedMessage?.id === message.id ? failedMessage.message : undefined}
                  onRetry={failedMessage?.id === message.id ? retryFailedMessage : undefined}
                />
              ))}
              {isSending ? <TypingIndicator key="typing" /> : null}
            </AnimatePresence>
          </div>
        )}
        {showJump ? (
          <Button variant="secondary" size="compact" className="sticky bottom-3 left-1/2 z-10 -translate-x-1/2" onClick={() => { scrollToBottom(); }}>
            Jump to latest
          </Button>
        ) : null}
      </div>
      <div className="chat-composer-area grid gap-3 border-t border-border bg-bg pt-4">
        {booking ? <BookingStatusPanel booking={booking} /> : null}
        <ChatComposer value={draft} isPending={isSending} disabled={isClearing} onChange={setDraft} onSubmit={() => { handleSend(draft); }} />
      </div>
    </section>
  );
}
