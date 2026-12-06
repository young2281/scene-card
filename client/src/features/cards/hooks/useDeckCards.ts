// features/cards/hooks/useDeckCards.ts — 덱 안 카드 목록 (응답이 Card 모양이라 cards 쪽에 둠 → features끼리 import 안 함)
import { useQuery } from "@tanstack/react-query";
import { fetchDeckCards } from "../api";
import { cardKeys } from "../queryKeys";

export const useDeckCards = (deckId: number) =>
  useQuery({ queryKey: cardKeys.deck(deckId), queryFn: () => fetchDeckCards(deckId) });
