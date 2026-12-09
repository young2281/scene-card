// features/profile/hooks/useDeactivate.ts — 회원 탈퇴(12/9부터 즉시 삭제). 성공하면 로그아웃 → AuthProvider가 캐시 비움 · RequireAuth가 /login으로
import { useMutation } from "@tanstack/react-query";
import { deleteMe } from "../api/profile"; // ← 12/9 deactivateMe → deleteMe
import { supabase } from "../../../lib/supabase";

export function useDeactivate() {
  return useMutation({
    mutationFn: deleteMe,
    onSuccess: () => supabase.auth.signOut(), // 계정이 지워져도 브라우저에 남은 세션은 지워야 함
  });
}
