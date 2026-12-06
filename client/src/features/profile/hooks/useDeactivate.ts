// features/profile/hooks/useDeactivate.ts — 계정 비활성화. 성공하면 로그아웃 → AuthProvider가 캐시 비움 · RequireAuth가 /login으로
import { useMutation } from "@tanstack/react-query";
import { deactivateMe } from "../api/profile";
import { supabase } from "../../../lib/supabase";

export function useDeactivate() {
  return useMutation({
    mutationFn: deactivateMe,
    onSuccess: () => supabase.auth.signOut(),
  });
}
