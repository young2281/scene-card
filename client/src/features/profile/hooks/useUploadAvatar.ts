// features/profile/hooks/useUploadAvatar.ts — 사진 올리기 · 지우기. 성공하면 내 프로필 다시 받음
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { removeAvatar, uploadAvatar } from "../api/profile";
import { profileKeys } from "../queryKeys";

export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: uploadAvatar,
    onSuccess: () => qc.invalidateQueries({ queryKey: profileKeys.me }),
  });
}

export function useRemoveAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: removeAvatar,
    onSuccess: () => qc.invalidateQueries({ queryKey: profileKeys.me }),
  });
}
