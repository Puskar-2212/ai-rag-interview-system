import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { AppShell } from "./components/layout/Sidebar";
import { Spinner } from "./components/ui/spinner";

const ChatView = lazy(() => import("./features/chat/ChatView"));
const DocumentsView = lazy(() => import("./features/documents/DocumentsView"));
const BookingsView = lazy(() => import("./features/bookings/BookingsView"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
});

function RoutedViews() {
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion() === true;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: prefersReducedMotion ? 0.01 : 0.16, ease: [0.2, 0, 0, 1] }}
      >
        <Suspense fallback={<div className="grid min-h-40 place-items-center"><Spinner /></div>}>
          <Routes location={location}>
            <Route path="/" element={<ChatView />} />
            <Route path="/chat" element={<Navigate to="/" replace />} />
            <Route path="/documents" element={<DocumentsView />} />
            <Route path="/bookings" element={<BookingsView />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppShell>
          <RoutedViews />
        </AppShell>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
