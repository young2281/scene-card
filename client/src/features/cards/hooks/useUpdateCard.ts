// features/cards/hooks/useUpdateCard.ts — 카드 수정. 성공하면 "cards"로 시작하는 캐시를 전부 다시 받음
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateCard } from "../api";
import type { CardPatch } from "../types";
import { cardKeys } from "../queryKeys";

export function useUpdateCard() {
  const qc = useQueryClient();
  return useMutation({ // 서버 데이터를 바꿈 (추가 · 수정 · 삭제). mutate()를 불러야 실행됨
    mutationFn: ({ id, patch }: { id: number; patch: CardPatch }) => updateCard(id, patch),
    // 12/8 데이터 일관성: 고친 내용이 복습 · 단어장에도 보이게 "다시 받아" (처리는 lib/queryClient.ts의 syncCaches)
    //   버리기(removes)가 아닌 이유: 복습 도중에도 카드를 고칠 수 있음 → 진행 중인 복습을 날리면 안 됨
    meta: {
      invalidates: [
        ["review", "queue"], // 복습 화면
        ["phrases"], // 단어장 (문장이 바뀜)
      ],
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: cardKeys.all }), // invalidateQueries: 카드 캐시를 낡음으로 표시하고 서버에서 새로 받아옴
  });
}
