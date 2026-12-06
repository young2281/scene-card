// lib/cover.ts — 덱 표지 배경 (올린 표지 → 첫 카드 영상 썸네일 → 회색). 홈 · 검색창 · 둘러보기가 같이 씀
import { youtubeThumb } from "./youtube";

export function coverBackground(coverUrl: string | null, coverVideoId: string | null): string {
  const img = coverUrl || (coverVideoId ? youtubeThumb(coverVideoId) : null);
  return img
    ? `linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), center / cover url("${img}"), var(--tint-blue)` // 글자가 보이게 살짝 어둡게
    : "var(--tint-blue)";
}
