// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,          // Fresh until explicitly invalidated by a user action
      gcTime: 15 * 60_000,          // Retains visited pages in memory for 15 minutes
      refetchOnWindowFocus: false,  // Switching tabs triggers 0 DB reads
      refetchOnReconnect: false,    // Network blips trigger 0 DB reads
      refetchOnMount: false,        // Re-entering a cached route triggers 0 DB reads
      retry: 1,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);
