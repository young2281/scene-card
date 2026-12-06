// pages/LibraryPage/useCardDecks.ts — 카드 ↔ 덱 관계 계산. 저장소 · 학습 화면이 같이 씀
// pages 쪽에 두는 이유: cards와 decks를 둘 다 가져와야 함 (features끼리는 import 금지, pages는 여러 features를 써도 됨)
import { useMemo } from "react";
import { useCards } from "../../features/cards/hooks/useCards";
import { useDecks } from "../../features/decks/hooks/useDecks";
import type { Deck } from "../../features/decks/types";

export function useCardDecks() {
  const cards = useCards();
  const decks = useDecks(); // GET /api/decks → [{ deck, coverVideoId, cardIds }]

  // 두 데이터가 바뀔 때만 다시 계산함
  const { decksByCard, unsorted } = useMemo(() => {
    const decksByCard = new Map<number, Deck[]>(); // 카드 id → 이 카드가 들어 있는 덱들
    for (const { deck, cardIds } of decks.data ?? []) {
      for (const id of cardIds) decksByCard.set(id, [...(decksByCard.get(id) ?? []), deck]);
    }
    const unsorted = (cards.data ?? []).filter((c) => !decksByCard.has(c.id)); // 어느 덱에도 없는 카드
    return { decksByCard, unsorted };
  }, [cards.data, decks.data]);

  return {
    cards: cards.data ?? [], // 내 카드 전부
    decks: decks.data ?? [], // 내 덱 전부 ({ deck, coverVideoId, cardIds })
    unsorted, // 정리 안 된 카드
    decksOf: (cardId: number) => decksByCard.get(cardId) ?? [], // 이 카드가 속한 덱 목록
    isPending: cards.isPending || decks.isPending, // 둘 중 하나라도 받는 중이면 로딩
    error: cards.error ?? decks.error,
  };
}
// 쓰는 법: const { unsorted, decksOf } = useCardDecks();
//   저장소 "정리 안 된 카드" = unsorted / 카드 옆 덱 이름 = decksOf(card.id).map((d) => d.title)
