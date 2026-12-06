// features/cards/api.ts — 카드 서버 요청 함수. 서버 주소 하나(GET /api/cards 등)당 함수 하나
import { apiClient } from "../../lib/apiClient";
import type { Card, CardPatch } from "./types";

export const fetchMyCards = () =>
  apiClient.get<{ cards: Card[] }>("/api/cards").then((d) => d.cards); // GET /api/cards

export const fetchDeckCards = (deckId: number) =>
  apiClient.get<{ cards: Card[] }>(`/api/decks/${deckId}/cards`).then((d) => d.cards); // 덱 안 카드 (덱 안 순서대로)

export const updateCard = (id: number, patch: CardPatch) =>
  apiClient.patch<{ card: Card }>(`/api/cards/${id}`, patch).then((d) => d.card); // PATCH /api/cards/:id

// 문장 하나 번역 (POST /api/translate: 서버 캐시 → 없으면 Google). 카드 편집에서 영어를 고치면 부름
export const translateSentence = (text: string) =>
  apiClient.post<{ translated: string }>("/api/translate", { text }).then((d) => d.translated);
// AI(Gemini)로 다시 해석 (같은 주소에 engine: "ai"). "AI로 다시 해석" 버튼을 눌렀을 때만 부름 · 서버가 문장별로 캐시
export const translateSentenceAi = (text: string) =>
  apiClient.post<{ translated: string }>("/api/translate", { text, engine: "ai" }).then((d) => d.translated);

export const deleteCard = (id: number) => apiClient.delete<null>(`/api/cards/${id}`); // DELETE → data 없음
// (카드 만들기 POST /api/cards 는 확장 전용이라 웹엔 없음)
