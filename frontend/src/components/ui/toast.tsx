import type React from "react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { cn } from "../../lib/cn";
import { Button } from "./button";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
}

export interface ToastContextValue {
  toast: (message: Omit<ToastMessage, "id">) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const timers = useRef<Map<string, number>>(new Map());

  const dismiss = (id: string): void => {
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
    setMessages((current) => current.filter((message) => message.id !== id));
  };

  const toast = (message: Omit<ToastMessage, "id">): void => {
    const id = crypto.randomUUID();
    setMessages((current) => [...current, { ...message, id }]);
    timers.current.set(id, window.setTimeout(() => dismiss(id), 4000));
  };

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {createPortal(
        <div
          className="fixed bottom-6 right-6 z-[100] grid w-[calc(100%-3rem)] max-w-sm gap-2"
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.map((message) => (
            <article
              key={message.id}
              className={cn(
                "grid grid-cols-[1fr_auto] gap-3 rounded-card border border-border bg-bg p-4 text-text shadow-[var(--shadow-popover)]",
              )}
              onMouseEnter={() => {
                const timer = timers.current.get(message.id);
                if (timer !== undefined) window.clearTimeout(timer);
              }}
              onMouseLeave={() => {
                timers.current.set(
                  message.id,
                  window.setTimeout(() => dismiss(message.id), 4000),
                );
              }}
            >
              <div>
                <p className="text-small font-medium">{message.title}</p>
                {message.description ? (
                  <p className="mt-1 text-small text-text-muted">{message.description}</p>
                ) : null}
              </div>
              <Button
                variant="ghost"
                size="compact"
                aria-label="Dismiss notification"
                className="w-8 px-0"
                onClick={() => dismiss(message.id)}
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </article>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
