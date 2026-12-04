import { apiRequest, apiRequestVoid } from "./client";
import { ChatResponseSchema } from "./schemas";

export function sendChatMessage(sessionId: string, message: string, signal?: AbortSignal) {
  return apiRequest("/api/v1/chat", ChatResponseSchema, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, message }),
    signal,
  });
}

export function clearChat(sessionId: string, signal?: AbortSignal) {
  return apiRequestVoid(`/api/v1/chat/${encodeURIComponent(sessionId)}`, { method: "DELETE", signal });
}
