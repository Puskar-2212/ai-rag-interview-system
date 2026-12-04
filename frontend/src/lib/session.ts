import { CHAT_MESSAGES_STORAGE_KEY, CHAT_SESSION_STORAGE_KEY } from "../config";
import { BookingStatusSchema, SourceSchema } from "./api/schemas";
import { z } from "zod";

const ChatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  createdAt: z.string(),
  sources: z.array(SourceSchema).optional(),
  booking: BookingStatusSchema.optional(),
});

export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export function getChatSessionId(): string {
  try {
    const stored = localStorage.getItem(CHAT_SESSION_STORAGE_KEY);
    if (stored) return stored;
    const created = crypto.randomUUID();
    localStorage.setItem(CHAT_SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

export function createChatSessionId(): string {
  const created = crypto.randomUUID();
  try {
    localStorage.setItem(CHAT_SESSION_STORAGE_KEY, created);
  } catch {
    return created;
  }
  return created;
}

export function readChatMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(CHAT_MESSAGES_STORAGE_KEY);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: unknown) => {
      const parsed = ChatMessageSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

export function saveChatMessages(messages: ChatMessage[]): void {
  try {
    sessionStorage.setItem(CHAT_MESSAGES_STORAGE_KEY, JSON.stringify(messages));
  } catch {
    return;
  }
}

