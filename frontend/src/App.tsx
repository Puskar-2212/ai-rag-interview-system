import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<main>Chat</main>} />
          <Route path="/chat" element={<Navigate to="/" replace />} />
          <Route path="*" element={<main>Docs Assistant</main>} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
