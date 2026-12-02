// src/utils/stats.ts
// 프로필 통계 계산: 날짜별 복습 수 · 히트맵 · 최근 7일 · 연속 학습일 (DB 없이 숫자만으로 계산)
// 12/2: EnglishCard server/db.js의 dayKey · buildHeatmap · buildWeek · streaksOf를 가져와서
//       날짜 계산을 전부 utils/date.ts(한국 기준)로 바꿈
// 쓰는 곳: services/profiles.service.ts getMyStats

import { addDaysToKey, dayKeyKst, weekdayOfKey } from "./date";

export const HEAT_WEEKS = 3; // 히트맵 = 최근 3주 (일~토 × 3 = 21칸)

// 복습 기록 한 줄에서 필요한 칸 (review_logs)
export interface ReviewLogLike {
  reviewed_at: string;
}

// ① 기록들 → 날짜별 복습 수 ("2026-12-02" → 17)
//    12/2: 별 · 연속일은 profiles에 저장해 두므로(마이그레이션 profiles_study_stats) 여기서 안 셈
//          그래서 기록도 히트맵 기간(최대 21일)만 넘겨받음
export function countByDayKst(logs: ReviewLogLike[]): Map<string, number> {
  const countByDay = new Map<string, number>();
  for (const log of logs) {
    const key = dayKeyKst(new Date(log.reviewed_at));
    countByDay.set(key, (countByDay.get(key) ?? 0) + 1);
  }
  return countByDay;
}

// 히트맵 첫 칸 날짜 = 이번 주 토요일에서 20일 전 (3주 전 일요일)
// service가 이 날짜부터의 기록만 DB에서 가져옴 → 오늘에 따라 15~21일 치
export function heatmapStartKey(todayKey: string): string {
  const end = addDaysToKey(todayKey, 6 - weekdayOfKey(todayKey)); // 이번 주 토요일
  return addDaysToKey(end, -(HEAT_WEEKS * 7 - 1));
}

// 하루 복습 수 → 칸 색 진하기 0~3
export function intensityOf(count: number): number {
  if (count <= 0) return 0;
  if (count <= 5) return 1;
  if (count <= 12) return 2;
  return 3;
}

export interface HeatmapCell {
  date: string; // "2026-12-02"
  label: string; // 칸 아래 숫자 (매월 1일은 "12/1")
  cards: number; // 그날 복습 수
  intensity: number; // 0~3
  today?: true;
  future?: true; // 이번 주 남은 날 (아직 안 옴)
}

// ② 히트맵: 이번 주 토요일까지, 그 3주 전 일요일부터 21칸
export function buildHeatmap(countByDay: Map<string, number>, todayKey: string): HeatmapCell[] {
  const start = heatmapStartKey(todayKey); // 3주 전 일요일
  const cells: HeatmapCell[] = [];
  for (let i = 0; i < HEAT_WEEKS * 7; i++) {
    const key = addDaysToKey(start, i);
    const future = key > todayKey; // 글자 비교 = 날짜 비교
    const count = future ? 0 : countByDay.get(key) ?? 0;
    const [, month, day] = key.split("-").map(Number);
    cells.push({
      date: key,
      label: day === 1 ? `${month}/1` : String(day),
      cards: count,
      intensity: intensityOf(count),
      ...(key === todayKey ? { today: true as const } : {}),
      ...(future ? { future: true as const } : {}),
    });
  }
  return cells;
}

// ③ 최근 7일(오늘 포함) 복습했는지 → 홈의 점 7개
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
export function buildWeek(countByDay: Map<string, number>, todayKey: string) {
  const cells = [];
  for (let i = 6; i >= 0; i--) {
    const key = addDaysToKey(todayKey, -i);
    cells.push({
      date: key,
      label: i === 0 ? "오늘" : WEEKDAY[weekdayOfKey(key)],
      done: (countByDay.get(key) ?? 0) > 0,
      ...(i === 0 ? { today: true as const } : {}),
    });
  }
  return cells;
}

// ④ 지금 연속 학습일 (저장된 값을 화면에 보여 줄 때)
//   profiles.streak_days는 "복습할 때만" 갱신됨 → 3일 쉬어도 DB에는 옛 숫자가 남아 있음
//   마지막 학습일이 오늘이나 어제면 그대로 (어제 했으면 오늘 밤까지는 안 끊긴 걸로), 그보다 전이면 끊김 → 0
export function currentStreak(
  streakDays: number,
  lastStudyDay: string | null, // "2026-12-01" (DB date 칸), null = 아직 복습 안 함
  todayKey: string,
): number {
  if (!lastStudyDay) return 0;
  return lastStudyDay >= addDaysToKey(todayKey, -1) ? streakDays : 0; // 글자 비교 = 날짜 비교
}
