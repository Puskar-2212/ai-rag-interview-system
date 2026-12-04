import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AnimatePresence } from "motion/react";
import { RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

import { ApiError } from "../../lib/api/client";
import { clearChat, sendChatMessage } from "../../lib/api/chat";
import { listDocuments } from "../../lib/api/documents";
import { createChatSessionId, getChatSessionId, readChatMessages, saveChatMessages, type ChatMessage } from "../../lib/session";
import { Button } from "../../components/ui/button";
import { EmptyState } from "../../components/ui/empty-state";
import { InlineError } from "../../components/ui/inline-error";
import { PageHeader } from "../../components/layout/PageHeader";
import { useStickToBottom } from "../../hooks/useStickToBottom";
import { BookingStatusPanel } from "./BookingStatusPanel";
import { ChatComposer } from "./ChatComposer";
import { Message, TypingIndicator } from "./Message";

interface FailedMessage {
  id: string;
  message: string;
}

function failureMessage(error: Error): string {
  return error instanceof ApiError ? error.message : "Could not send this message.";
}

export default function ChatView() {
  const [sessionId, setSessionId] = useState(getChatSessionId);
  const [messages, setMessages] = useState<ChatMessage[]>(readChatMessages);
  const [draft, setDraft] = useState("");
  const [failedMessage, setFailedMessage] = useState<FailedMessage | null>(null);
  const chat = useMutation({ mutationFn: ({ id, message }: { id: string; message: string }) => sendChatMessage(id, message) });
  const clear = useMutation({ mutationFn: (id: string) => clearChat(id) });
  const documentCount = useQuery({
    queryKey: ["documents", "chat-empty-state"],
    queryFn: ({ signal }) => listDocuments(1, 0, signal),
    staleTime: 30_000,
  });
  const { containerRef, showJump, scrollToBottom, handleScroll } = useStickToBottom(messages.length);
  const lastBookingMessage = [...messages].reverse().find((message) => message.role === "assistant" && message.booking);
  const booking = lastBookingMessage?.booking;

  useEffect(() => {
    saveChatMessages(messages);
  }, [messages]);

  const sendMessage = async (message: string, existingId?: string): Promise<void> => {
    const text = message.trim();
    if (!text || chat.isPending || clear.isPending) return;
    const messageId = existingId ?? crypto.randomUUID();
    setFailedMessage(null);
    if (!existingId) {
      setMessages((current) => {
        const withoutConfirmation = booking?.status === "confirmed"
          ? current.map((item) => {
              if (item.booking?.status !== "confirmed") return item;
              const updated = { ...item };
              delete updated.booking;
              return updated;
            })
          : current;
        return [...withoutConfirmation, { id: messageId, role: "user", content: text, createdAt: new Date().toISOString() }];
      });
      setDraft("");
      scrollToBottom(true);
    }
    try {
      const response = await chat.mutateAsync({ id: sessionId, message: text });
      setSessionId(response.session_id);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: response.answer,
          createdAt: new Date().toISOString(),
          sources: response.sources,
          booking: response.booking,
        },
      ]);
    } catch (error) {
      setFailedMessage({ id: messageId, message: failureMessage(error instanceof Error ? error : new Error()) });
    }
  };

  const startNewConversation = async (): Promise<void> => {
    if (chat.isPending || clear.isPending) return;
    try {
      await clear.mutateAsync(sessionId);
      const nextSession = createChatSessionId();
      setSessionId(nextSession);
      setMessages([]);
      saveChatMessages([]);
      setFailedMessage(null);
      setDraft("");
    } catch (error) {
      setFailedMessage({ id: "new-conversation", message: failureMessage(error instanceof Error ? error : new Error()) });
    }
  };

  const retryFailedMessage = (): void => {
    const failed = failedMessage;
    if (!failed) return;
    const message = messages.find((item) => item.id === failed.id);
    if (message?.role === "user") void sendMessage(message.content, message.id);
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
          <Button variant="ghost" size="compact" onClick={() => { void startNewConversation(); }} disabled={chat.isPending || clear.isPending}>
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
              {chat.isPending ? <TypingIndicator key="typing" /> : null}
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
        <ChatComposer value={draft} isPending={chat.isPending} disabled={clear.isPending} onChange={setDraft} onSubmit={() => { void sendMessage(draft); }} />
      </div>
    </section>
  );
}
