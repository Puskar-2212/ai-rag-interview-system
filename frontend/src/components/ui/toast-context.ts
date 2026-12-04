import { createContext, useContext } from "react";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
}

export interface ToastContextValue {
  toast: (message: Omit<ToastMessage, "id">) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
