// features/review/types.ts — 서버 ReviewCardData에서 복습 화면에 쓰는 칸만
export interface ReviewCard {
  id: number;
  videoId: string;
  original: string;
  translation: string;
  memo: string;
  startSeconds: number;
  endSeconds: number;
  lastRating: number | null; // null = 새 카드
  phrases?: { text: string; occurrence: number }[]; // 12/7 형광펜 (복습 화면에서도 보이게)
  nextDays: [number, number, number]; // [모름, 헷갈림, 기억함]을 누르면 각각 며칠 뒤 → 버튼 아래 "N일 뒤"
}
export type Rating = 1 | 2 | 3; // 1 모름 · 2 헷갈림 · 3 기억함
export interface ReviewResult { intervalDays: number; nextReviewAt: string } // 서버는 card도 주지만 화면엔 이 둘만 씀
