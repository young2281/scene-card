// features/cards/hooks/useDeleteCard.ts — 카드 삭제. 성공하면 정리할 캐시 칸을 meta에 적음
import { useMutation } from "@tanstack/react-query";
import { cardKeys, phraseKeys, profileKeys, reviewKeys } from "../../../lib/queryKeys";
import { deleteCard } from "../api";

export function useDeleteCard() {
  return useMutation({
    mutationFn: (id: number) => deleteCard(id), // DELETE /api/cards/:id
    // 12/8 데이터 일관성: 지운 카드가 다른 화면 캐시에 남지 않게 (처리는 lib/queryClient.ts의 syncCaches)
    // 12/21: 이름표를 글자 대신 lib/queryKeys.ts에서 가져옴 · 카드 목록 무효화도 onSuccess에서 meta로 옮김
    //   syncCaches가 다시 받기를 기다리므로 mutateAsync도 다 받을 때까지 안 끝남 (전과 같음)
    meta: {
      invalidates: [cardKeys.all], // 카드 목록
      removes: [
        reviewKeys.queue, // 복습 화면
        profileKeys.stats, // 홈 "오늘 카드 N장"
        phraseKeys.all, // 단어장 (지운 카드의 형광펜 표현도 DB에서 같이 지워짐)
      ],
    },
    // 덱의 cardCount · cardIds도 바뀜 → 덱 캐시 무효화는 쓰는 페이지에서 (LibraryPage의 run)
  });
}
