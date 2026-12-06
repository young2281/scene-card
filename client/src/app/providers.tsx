// app/providers.tsx — 앱 전체를 감싸는 Provider를 한 곳에
// 순서: QueryClientProvider 바깥 → AuthProvider 안 (Auth 안에서 Query를 쓸 수 있게)
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { queryClient } from "../lib/queryClient";
import { AuthProvider } from "../features/auth/AuthProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
