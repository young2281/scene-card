// features/auth/hooks/useAuthProviders.ts — 켜져 있는 로그인 방법 (GET /api/auth/providers)
// 서버가 Supabase 설정을 보고 { google: { enabled }, naver: { enabled } }만 돌려줌 → 꺼진 버튼은 안 보임
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../../lib/apiClient";

type AuthProviders = {
  email: { enabled: boolean };
  google: { enabled: boolean };
  naver: { enabled: boolean };
};

export const useAuthProviders = () =>
  useQuery({
    queryKey: ["auth", "providers"],
    queryFn: () => apiClient.get<AuthProviders>("/api/auth/providers"),
    staleTime: 10 * 60_000, // 설정은 자주 안 바뀜 → 10분 동안 다시 안 받음
    retry: false, // 실패하면 소셜 버튼만 안 보이고 이메일 로그인은 그대로
  });
