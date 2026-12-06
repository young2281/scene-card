// features/cards/hooks/useDeleteCard.ts — 카드 삭제. 성공하면 카드 캐시를 새로 받음
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteCard } from "../api";
import { cardKeys } from "../queryKeys";

export function useDeleteCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteCard(id), // DELETE /api/cards/:id
    onSuccess: () => {
      // 덱의 cardCount · cardIds도 바뀜 → 덱 캐시 무효화는 쓰는 페이지에서 (기능끼리 안 엮으려고)
      return qc.invalidateQueries({ queryKey: cardKeys.all }); // 카드 목록. return → 다 받을 때까지 로딩
    },
  });
}
