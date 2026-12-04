import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "./components/layout/Sidebar";
import { Spinner } from "./components/ui/spinner";

const ChatView = lazy(() => import("./features/chat/ChatView"));
const DocumentsView = lazy(() => import("./features/documents/DocumentsView"));
const BookingsView = lazy(() => import("./features/bookings/BookingsView"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppShell>
          <Suspense fallback={<div className="grid min-h-40 place-items-center"><Spinner /></div>}>
            <Routes>
              <Route path="/" element={<ChatView />} />
              <Route path="/chat" element={<Navigate to="/" replace />} />
              <Route path="/documents" element={<DocumentsView />} />
              <Route path="/bookings" element={<BookingsView />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppShell>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
