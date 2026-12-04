import { CHAT_MESSAGES_STORAGE_KEY, CHAT_SESSION_STORAGE_KEY } from "../config";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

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
    return value.filter(isChatMessage);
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

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== "object" || value === null) return false;
  return "id" in value && typeof value.id === "string" &&
    "role" in value && (value.role === "user" || value.role === "assistant") &&
    "content" in value && typeof value.content === "string" &&
    "createdAt" in value && typeof value.createdAt === "string";
}
