// features/cards/hooks/useDeleteCard.ts — 카드 삭제. 성공하면 카드 캐시를 새로 받음
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteCard } from "../api";
import { cardKeys } from "../queryKeys";

export function useDeleteCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteCard(id), // DELETE /api/cards/:id
    // 12/8 데이터 일관성: 지운 카드가 다른 화면 캐시에 남지 않게 복사본을 버림 (처리는 lib/queryClient.ts의 syncCaches)
    //   다른 기능 파일은 import 안 하고 이름표만 글자로 (features끼리 import 금지)
    meta: {
      removes: [
        ["review", "queue"], // 복습 화면
        ["profile", "stats"], // 홈 "오늘 카드 N장"
        ["phrases"], // 단어장 (지운 카드의 형광펜 표현도 DB에서 같이 지워짐)
      ],
    },
    onSuccess: () => {
      // 덱의 cardCount · cardIds도 바뀜 → 덱 캐시 무효화는 쓰는 페이지에서 (기능끼리 안 엮으려고)
      return qc.invalidateQueries({ queryKey: cardKeys.all }); // 카드 목록. return → 다 받을 때까지 로딩
    },
  });
}
