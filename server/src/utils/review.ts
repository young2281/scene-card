// src/utils/review.ts
// 복습 간격 계산 (DB · 요청을 안 쓰는 순수 함수, EnglishCard review.js와 같은 규칙)
// 12/2: cards.service.ts 안에 있던 걸 여기로 옮김 → 테스트 파일이 Supabase 설정 없이 바로 불러서 숫자만 확인 가능
// 쓰는 곳: services/cards.service.ts (listReviewQueue의 nextDays, reviewCard의 다음 복습일)
//
//   모름(1)   → easyStreak 0, 간격 = daysHard
//   헷갈림(2) → easyStreak 0, 간격 = daysMid
//   기억함(3) → easyStreak +1, 간격 = daysEasy × easyStreak (최대 60일)
//   예) daysEasy 2: 기억함을 연속으로 누르면 2일 → 4일 → 6일 … → 60일에서 멈춤

import type { Rating } from "../types/card.types";

export const MAX_INTERVAL_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000; // 하루 = 밀리초

// 프로필의 간격 설정 세 칸 (ProfileData에서 이 세 칸만 있으면 됨)
export interface ReviewSettings {
  daysEasy: number;
  daysMid: number;
  daysHard: number;
}

export function nextReview(
  r: Rating, // 이번 평가
  easyStreak: number, // 지금까지 '기억함' 연속 횟수
  settings: ReviewSettings,
  now = new Date(),
) {
  let streak: number;
  let intervalDays: number;
  if (r === 3) {
    streak = easyStreak + 1;
    intervalDays = Math.min(settings.daysEasy * streak, MAX_INTERVAL_DAYS);
  } else if (r === 2) {
    streak = 0;
    intervalDays = settings.daysMid;
  } else {
    streak = 0;
    intervalDays = settings.daysHard;
  }
  return {
    easyStreak: streak, // 저장할 새 연속 횟수
    intervalDays, // 며칠 뒤
    nextReviewAt: new Date(now.getTime() + intervalDays * DAY_MS), // 다음 복습 시각
  };
}

// ── 오늘 복습할 카드 고르기 (12/2 결정: 복습 우선순위, 구현 방식 B) ──
// DB는 "복습할 때가 된 카드"(새 카드 + next_review_at이 지난 카드)만 가져오고,
// 순서 · 개수는 여기서 정함 → 우선순위 규칙이 한 곳에 모이고 DB 없이 테스트 가능
//
// 순서 (원래 규칙: SceneCard/specs.md)
//   1 어려움: 마지막 평가 모름(1)
//   2 새 카드: 한 번도 평가 안 함 (next_review_at null)
//   3 중간:  마지막 평가 헷갈림(2)
//   4 쉬움:  마지막 평가 기억함(3) → 빼지 않고 맨 뒤
//   같은 등급 안: 복습일을 넘긴 날이 길수록 앞 (next_review_at이 이를수록)
//                 새 카드끼리는 먼저 저장한 카드부터 (id가 작을수록)
// 개수: dailyLimit장까지. 새 카드 하루 한도는 안 둠 (12/2 결정)

// 정렬에 필요한 칸만 (cards 한 줄이면 다 있음)
export interface ReviewCandidate {
  id: number;
  last_rating: number | null;
  next_review_at: string | null;
}

// 등급 숫자: 작을수록 먼저
export function reviewTier(card: ReviewCandidate): number {
  if (card.next_review_at === null) return 2; // 새 카드
  if (card.last_rating === 1) return 1; // 어려움
  if (card.last_rating === 3) return 4; // 쉬움
  return 3; // 중간 (헷갈림, 또는 last_rating 칸이 생기기 전에 복습한 카드)
}

export function pickReviewCards<T extends ReviewCandidate>(
  dueCards: T[], // 복습할 때가 된 카드들 (순서 상관없음)
  dailyLimit: number,
): T[] {
  return [...dueCards] // 원본 배열은 건드리지 않게 복사해서 정렬
    .sort((a, b) => {
      const tier = reviewTier(a) - reviewTier(b);
      if (tier !== 0) return tier; // 등급이 다르면 등급 순
      if (a.next_review_at && b.next_review_at && a.next_review_at !== b.next_review_at)
        return a.next_review_at < b.next_review_at ? -1 : 1; // ISO 시각 문자열은 글자 비교 = 시간 비교
      return a.id - b.id; // 새 카드끼리 · 시각이 같으면 먼저 저장한 카드
    })
    .slice(0, dailyLimit); // 앞에서 dailyLimit장
}

// "오늘"이 언제 시작하는지(한국 자정)는 utils/date.ts의 startOfTodayKst (12/2: 히트맵과 같이 쓰려고 옮김)

// 오늘 더 보여 줄 수 있는 장수 = dailyLimit - 오늘 이미 복습한 수 (0 아래로는 안 내려감)
export function remainingToday(dailyLimit: number, reviewedToday: number): number {
  return Math.max(0, dailyLimit - reviewedToday);
}
