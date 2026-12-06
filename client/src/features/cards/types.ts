// features/cards/types.ts — 서버가 보내 주는 카드 모양 (server/src/types/card.types.ts 의 CardData를 그대로 복사)
export interface Card {
  id: number;
  sourceCardId: number | null; // null = 내가 저장, 숫자 = 공유 덱에서 복사
  videoId: string;
  original: string;
  translation: string;
  memo: string;
  startSeconds: number;
  endSeconds: number;
  easyStreak: number;
  lastRating: number | null;
  intervalDays: number;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  createdAt: string;
}
export type CardPatch = Partial<Pick<Card, "original" | "translation" | "memo" | "startSeconds" | "endSeconds">>;
