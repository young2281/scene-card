// lib/time.ts — 초 ↔ "m:ss" 시각 글자 변환 + 복습 날짜 표시. 카드 줄 · 카드 수정 폼 · 저장소가 같이 씀

// 초 → "m:ss" (소수 첫째 자리까지: "m:ss.5")
export function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round((sec - m * 60) * 10) / 10;
  const whole = Math.floor(s);
  const dec = Math.round((s - whole) * 10);
  return `${m}:${whole < 10 ? "0" : ""}${whole}${dec ? `.${dec}` : ""}`;
}

// "0:56.5" / "56" / "1:02" → 초 (형식이 틀리면 null)
export function parseClock(txt: string): number | null {
  const m = /^\s*(?:(\d+):)?(\d{1,2}(?:\.\d)?)\s*$/.exec(txt || "");
  if (!m) return null;
  return (m[1] ? parseInt(m[1], 10) * 60 : 0) + parseFloat(m[2]);
}

// 카드의 복습 상태 (서버 기준과 같음: 비었거나 지금 시각이 지났으면 복습 필요)
// 복습 필요 → { due: true, text: "복습 필요" } / 아직 → "다음 복습 11월 20일" (올해가 아니면 연도도)
export function reviewStatus(nextReviewAt: string | null | undefined, now = new Date()): { due: boolean; text: string } {
  if (!nextReviewAt) return { due: true, text: "복습 필요" };
  const at = new Date(nextReviewAt);
  if (at.getTime() <= now.getTime()) return { due: true, text: "복습 필요" };
  if (at.toDateString() === now.toDateString()) return { due: false, text: "다음 복습 오늘" };
  const year = at.getFullYear() === now.getFullYear() ? "" : `${at.getFullYear()}년 `;
  return { due: false, text: `다음 복습 ${year}${at.getMonth() + 1}월 ${at.getDate()}일` };
}
