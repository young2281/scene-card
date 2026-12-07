// tests/review.test.ts — 복습 간격 · 오늘 복습할 카드 고르기 · 하루 한도 · 한국 자정 (12/8)
// 대상: src/utils/review.ts · src/utils/date.ts (DB · 요청 없는 순수 함수 → Supabase 설정 없이 바로 돌림)
import { MAX_INTERVAL_DAYS, nextReview, pickReviewCards, remainingToday, reviewTier, type ReviewCandidate } from "../src/utils/review";
import { dayKeyKst, startOfTodayKst } from "../src/utils/date";

const settings = { daysEasy: 2, daysMid: 1, daysHard: 0 }; // 프로필 간격 설정 예시
const DAY_MS = 24 * 60 * 60 * 1000;

describe("nextReview: 평가 → 다음 복습 간격", () => {
  const now = new Date("2026-12-08T00:00:00Z");

  it("모름(1)은 연속 기록을 0으로 되돌리고 daysHard 뒤", () => {
    expect(nextReview(1, 5, settings, now)).toMatchObject({ easyStreak: 0, intervalDays: 0 });
  });

  it("헷갈림(2)은 연속 기록을 0으로 되돌리고 daysMid 뒤", () => {
    expect(nextReview(2, 5, settings, now)).toMatchObject({ easyStreak: 0, intervalDays: 1 });
  });

  it("기억함(3)을 연속으로 누르면 2일 → 4일 → 6일로 늘어남", () => {
    expect(nextReview(3, 0, settings, now).intervalDays).toBe(2);
    expect(nextReview(3, 1, settings, now).intervalDays).toBe(4);
    expect(nextReview(3, 2, settings, now).intervalDays).toBe(6);
  });

  it(`기억함이 아무리 쌓여도 ${MAX_INTERVAL_DAYS}일에서 멈춤 (경계값)`, () => {
    expect(nextReview(3, 29, settings, now).intervalDays).toBe(60); // 2 × 30 = 60 딱 맞음
    expect(nextReview(3, 100, settings, now).intervalDays).toBe(60); // 202 → 60
  });

  it("다음 복습 시각 = 지금 + 간격일", () => {
    expect(nextReview(3, 1, settings, now).nextReviewAt.getTime()).toBe(now.getTime() + 4 * DAY_MS);
  });
});

describe("pickReviewCards: 오늘 복습할 카드 순서 · 개수", () => {
  // id · 마지막 평가 · 복습 예정 시각 (null = 새 카드)
  const card = (id: number, last_rating: number | null, next_review_at: string | null): ReviewCandidate => ({ id, last_rating, next_review_at });
  const easy = card(1, 3, "2026-12-01T00:00:00Z");
  const fresh2 = card(2, null, null);
  const mid = card(3, 2, "2026-12-01T00:00:00Z");
  const hardLate = card(4, 1, "2026-12-05T00:00:00Z");
  const hardEarly = card(5, 1, "2026-12-01T00:00:00Z"); // 더 오래 밀린 어려운 카드
  const fresh6 = card(6, null, null);

  it("등급 순: 어려움 → 새 카드 → 헷갈림 → 기억함", () => {
    expect([hardLate, fresh2, mid, easy].map(reviewTier)).toEqual([1, 2, 3, 4]);
  });

  it("같은 등급이면 오래 밀린 카드부터, 새 카드끼리는 먼저 저장한(id 작은) 카드부터", () => {
    const ids = pickReviewCards([easy, fresh6, mid, hardLate, fresh2, hardEarly], 10).map((c) => c.id);
    expect(ids).toEqual([5, 4, 2, 6, 3, 1]);
  });

  it("하루 한도만큼만 고름 (앞에서부터)", () => {
    expect(pickReviewCards([easy, fresh2, mid, hardLate], 2).map((c) => c.id)).toEqual([4, 2]);
  });

  it("원래 배열 순서는 건드리지 않음", () => {
    const input = [easy, fresh2, mid];
    pickReviewCards(input, 10);
    expect(input.map((c) => c.id)).toEqual([1, 2, 3]);
  });
});

describe("remainingToday: 하루 한도에서 오늘 한 만큼 빼기", () => {
  it.each([
    [20, 0, 20],
    [20, 19, 1],
    [20, 20, 0], // 경계: 딱 다 함
    [20, 25, 0], // 한도를 넘게 복습했어도 음수가 아님
  ])("한도 %i, 오늘 %i장 → %i장 남음", (limit, done, left) => {
    expect(remainingToday(limit, done)).toBe(left);
  });
});

describe("startOfTodayKst: 서버가 UTC여도 한국 자정 기준", () => {
  it("한국 12/1 23:59:59 (UTC 12/1 14:59:59) → 오늘은 한국 12/1", () => {
    const now = new Date("2026-12-01T14:59:59Z");
    expect(dayKeyKst(now)).toBe("2026-12-01");
    expect(startOfTodayKst(now).toISOString()).toBe("2026-11-30T15:00:00.000Z");
  });

  it("한국 12/2 00:00:00 (UTC 12/1 15:00) → 하루가 바뀜", () => {
    const now = new Date("2026-12-01T15:00:00Z");
    expect(dayKeyKst(now)).toBe("2026-12-02");
    expect(startOfTodayKst(now).toISOString()).toBe("2026-12-01T15:00:00.000Z");
  });
});
