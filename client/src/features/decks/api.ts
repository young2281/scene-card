// features/decks/api.ts — 덱 서버 요청 함수. 서버 주소 하나당 함수 하나
import { apiClient } from "../../lib/apiClient";
import type { Deck, DeckInput, DeckPatch, MyDeckItem, PublicDeckDetail, PublicDeckItem, PublicDeckQuery } from "./types";

// ── 로그인 필요 없음 ──
export const fetchPublicDecks = (q: PublicDeckQuery = {}) => {
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v)); // 빈 값은 빼고 ?category=…&q=…
  return apiClient.get<{ decks: PublicDeckItem[] }>(`/api/decks/public${qs.size ? `?${qs}` : ""}`).then((d) => d.decks);
};
export const fetchPublicDeck = (id: string) => apiClient.get<PublicDeckDetail>(`/api/decks/public/${id}`); // { deck, owner, saves, cards } 그대로

// ── 로그인 필요 ──
export const fetchMyDecks = () => apiClient.get<{ decks: MyDeckItem[] }>("/api/decks").then((d) => d.decks);
export const createDeck = (input: DeckInput) => apiClient.post<{ deck: Deck }>("/api/decks", input).then((d) => d.deck);
export const updateDeck = (id: number, patch: DeckPatch) =>
  apiClient.patch<{ deck: Deck }>(`/api/decks/${id}`, patch).then((d) => d.deck);
export const deleteDeck = (id: number, withCards = false) =>
  apiClient.delete<null>(`/api/decks/${id}${withCards ? "?withCards=true" : ""}`); // withCards: 이 덱에만 있던 카드도 같이 삭제
export const setDeckCards = (id: number, cardIds: number[]) =>
  apiClient.put<unknown>(`/api/decks/${id}/cards`, { cardIds }); // 덱 카드 목록을 이 순서로 통째로 교체
export const saveDeck = (id: number) => apiClient.post<{ deck: Deck }>(`/api/decks/${id}/save`).then((d) => d.deck); // 공유 덱을 내 덱으로 복사
export const uploadDeckCover = (id: number, file: File) =>
  apiClient.put<{ deck: Deck }>(`/api/decks/${id}/cover`, file).then((d) => d.deck); 
export const removeDeckCover = (id: number) =>
  apiClient.delete<{ deck: Deck }>(`/api/decks/${id}/cover`).then((d) => d.deck); // 다시 첫 카드 썸네일로

// 공유 덱 카드 한 장을 내 카드로 복사. deckId를 주면 그 내 덱 맨 끝에, 없으면 정리 안 된 카드로 (이미 있으면 409)
export const copyPublicCard = (publicDeckId: number, cardId: number, deckId?: number) =>
  apiClient.post<{ card: { id: number } }>(`/api/decks/public/${publicDeckId}/cards/${cardId}/copy`, deckId ? { deckId } : {}).then((d) => d.card);

// 덱 안 카드 목록(GET /api/decks/:id/cards)은 cards 쪽에 둠 (응답이 Card 모양)
