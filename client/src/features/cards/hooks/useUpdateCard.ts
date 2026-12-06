// features/cards/hooks/useUpdateCard.ts — 카드 수정. 성공하면 "cards"로 시작하는 캐시를 전부 다시 받음
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateCard } from "../api";
import type { CardPatch } from "../types";
import { cardKeys } from "../queryKeys";

export function useUpdateCard() {
  const qc = useQueryClient();
  return useMutation({ // 서버 데이터를 바꿈 (추가 · 수정 · 삭제). mutate()를 불러야 실행됨
    mutationFn: ({ id, patch }: { id: number; patch: CardPatch }) => updateCard(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: cardKeys.all }), // invalidateQueries: 카드 캐시를 낡음으로 표시하고 서버에서 새로 받아옴
  });
}
