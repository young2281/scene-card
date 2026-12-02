// src/utils/date.ts
// "한국 기준 하루" 계산 (DB · 요청을 안 쓰는 순수 함수)
// 12/2: 복습 대기열(오늘 남은 장수)과 프로필 통계(히트맵 · 연속 학습일)가 같은 기준을 쓰도록 한 곳에 모음
//   기준이 다르면 "히트맵 오늘 칸 30장"인데 대시보드는 "오늘 12장 남음"처럼 숫자가 안 맞게 됨
//
// 왜 9시간을 더하나
//   서버(Render 등)는 보통 UTC로 돌아감. getDate() · setHours() 같은 함수는 서버 시간대로 읽어서
//   한국 12/2 새벽 3시(UTC 12/1 18:00) 기록이 "12/1"로 잡힘
//   → 시각에 9시간을 더한 뒤 getUTC…로 읽으면 서버 시간대와 상관없이 한국 날짜가 나옴
// 🤔 해외 사용자까지 생각하면 프로필에 시간대 칸을 두거나 클라이언트가 시간대를 보내야 함

const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // 한국 = UTC + 9시간
const DAY_MS = 24 * 60 * 60 * 1000;

// 어떤 시각이든 → 한국 날짜 글자 "2026-12-02"
// 글자끼리 비교하면 날짜 순서와 같음 ("2026-12-01" < "2026-12-02")
export function dayKeyKst(date: Date): string {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

// 오늘(한국) 0시 = UTC로는 전날 15:00. DB에서 "오늘 기록"을 고를 때 씀
//   예) .gte("reviewed_at", startOfTodayKst().toISOString())
export function startOfTodayKst(now = new Date()): Date {
  const key = dayKeyKst(now); // "2026-12-02"
  return new Date(Date.parse(`${key}T00:00:00Z`) - KST_OFFSET_MS);
}

// 어떤 한국 날짜의 0시 → UTC 시각 ("2026-11-15" → 2026-11-14T15:00:00Z)
//   예) 히트맵 첫 칸 날짜부터 기록 가져오기: .gte("reviewed_at", startOfDayKst(start).toISOString())
export function startOfDayKst(key: string): Date {
  return new Date(Date.parse(`${key}T00:00:00Z`) - KST_OFFSET_MS);
}

// 날짜 글자에 n일 더하기/빼기 ("2026-12-02", -1 → "2026-12-01")
export function addDaysToKey(key: string, n: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

// 날짜 글자의 요일 (0=일 … 6=토)
export function weekdayOfKey(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}
