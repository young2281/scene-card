// features/cards/hooks/useUpdateCard.ts — 카드 수정. 성공하면 정리할 캐시 칸을 meta에 적음
import { useMutation } from "@tanstack/react-query";
import { cardKeys, phraseKeys, reviewKeys } from "../../../lib/queryKeys";
import { updateCard } from "../api";
import type { CardPatch } from "../types";

export function useUpdateCard() {
  return useMutation({ // 서버 데이터를 바꿈 (추가 · 수정 · 삭제). mutate()를 불러야 실행됨
    mutationFn: ({ id, patch }: { id: number; patch: CardPatch }) => updateCard(id, patch),
    // 12/8 데이터 일관성: 고친 내용이 복습 · 단어장에도 보이게 "다시 받아" (처리는 lib/queryClient.ts의 syncCaches)
    //   버리기(removes)가 아닌 이유: 복습 도중에도 카드를 고칠 수 있음 → 진행 중인 복습을 날리면 안 됨
    // 12/21: 카드 목록 무효화도 onSuccess에서 meta로 옮김
    meta: {
      invalidates: [
        cardKeys.all, // "cards"로 시작하는 캐시 전부 (덱 안 카드 포함)
        reviewKeys.queue, // 복습 화면
        phraseKeys.all, // 단어장 (문장이 바뀜)
      ],
    },
  });
}
