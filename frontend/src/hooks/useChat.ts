import { useCallback, useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { ApiError } from "../lib/api/client";
import { clearChat, sendChatMessage } from "../lib/api/chat";
import { createChatSessionId, getChatSessionId, readChatMessages, saveChatMessages, type ChatMessage } from "../lib/session";
import type { BookingStatus } from "../lib/api/schemas";

export interface FailedMessage {
  id: string;
  message: string;
}

function getFailureMessage(error: Error): string {
  return error instanceof ApiError ? error.message : "Could not send this message.";
}

export function useChat() {
  const [sessionId, setSessionId] = useState(getChatSessionId);
  const [messages, setMessages] = useState<ChatMessage[]>(readChatMessages);
  const [draft, setDraft] = useState("");
  const [failedMessage, setFailedMessage] = useState<FailedMessage | null>(null);
  const chatMutation = useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) => sendChatMessage(id, message),
  });
  const clearMutation = useMutation({ mutationFn: (id: string) => clearChat(id) });
  const latestBooking = [...messages].reverse().find((message) => message.role === "assistant" && message.booking);
  const booking: BookingStatus | undefined = latestBooking?.booking;

  useEffect(() => {
    saveChatMessages(messages);
  }, [messages]);

  const sendMessage = useCallback(async (message: string, existingId?: string): Promise<void> => {
    const text = message.trim();
    if (!text || chatMutation.isPending || clearMutation.isPending) return;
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
    }
    try {
      const response = await chatMutation.mutateAsync({ id: sessionId, message: text });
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
      setFailedMessage({ id: messageId, message: getFailureMessage(error instanceof Error ? error : new Error()) });
    }
  }, [booking?.status, chatMutation, clearMutation.isPending, sessionId]);

  const startNewConversation = useCallback(async (): Promise<void> => {
    if (chatMutation.isPending || clearMutation.isPending) return;
    try {
      await clearMutation.mutateAsync(sessionId);
      const nextSession = createChatSessionId();
      setSessionId(nextSession);
      setMessages([]);
      saveChatMessages([]);
      setFailedMessage(null);
      setDraft("");
    } catch (error) {
      setFailedMessage({ id: "new-conversation", message: getFailureMessage(error instanceof Error ? error : new Error()) });
    }
  }, [chatMutation.isPending, clearMutation, sessionId]);

  const retryFailedMessage = useCallback((): void => {
    const failed = failedMessage;
    if (!failed) return;
    const message = messages.find((item) => item.id === failed.id);
    if (message?.role === "user") void sendMessage(message.content, message.id);
  }, [failedMessage, messages, sendMessage]);

  return {
    sessionId,
    messages,
    draft,
    setDraft,
    booking,
    failedMessage,
    isSending: chatMutation.isPending,
    isClearing: clearMutation.isPending,
    sendMessage,
    startNewConversation,
    retryFailedMessage,
  };
}
