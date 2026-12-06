// features/profile/hooks/useUpdateMe.ts — 프로필 수정. 성공하면 내 프로필 다시 받음
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateMe } from "../api/profile";
import { profileKeys } from "../queryKeys";

/** silent: 설정 자동 저장처럼 가운데 로딩 없이 보낼 때 */
export function useUpdateMe({ silent = false } = {}) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent },
    mutationFn: updateMe,
    onSuccess: () => qc.invalidateQueries({ queryKey: profileKeys.me }),
  });
}
