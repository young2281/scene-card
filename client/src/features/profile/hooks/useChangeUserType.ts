// features/profile/hooks/useChangeUserType.ts — 권한 바꾸기. 성공하면 "profile"로 시작하는 캐시 다시 받음 (목록 + 내 프로필)
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { changeUserType, type UserType } from "../api/admin";

export function useChangeUserType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, userType }: { userId: string; userType: UserType }) => changeUserType(userId, userType),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile"] }),
  });
}
