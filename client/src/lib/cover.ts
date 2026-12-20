// lib/cover.ts — 덱 표지 배경 (올린 표지 → 첫 카드 영상 썸네일 → 회색). 홈 · 검색창 · 둘러보기가 같이 씀
import { youtubeThumb } from "./youtube";

// 12/7: 예전엔 모든 표지에 검은 막(35%)을 덮었음(표지 위 글자를 보이게) → 유튜브 썸네일을 바꾸면 안 돼서 기본은 그대로
//   dim: 표지 위에 글자를 올리는 곳만 true (지금은 그런 곳 없음 · 덱 칸 글자는 전부 표지 아래로 옮김)
// export function coverBackground(coverUrl: string | null, coverVideoId: string | null): string {
//   const img = coverUrl || (coverVideoId ? youtubeThumb(coverVideoId) : null);
//   return img
//     ? `linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), center / cover url("${img}"), var(--tint-blue)` // 글자가 보이게 살짝 어둡게
//     : "var(--tint-blue)";
// }
// 12/16: 표지 이미지 주소만 (올린 표지 → 첫 카드 영상 썸네일 → 없으면 null)
//   <img>로 그려서 받는 순서(loading · fetchPriority)를 정할 때 씀. CSS 배경은 순서를 못 정함
export function coverImage(coverUrl: string | null, coverVideoId: string | null): string | null {
  return coverUrl || (coverVideoId ? youtubeThumb(coverVideoId) : null);
}

export function coverBackground(coverUrl: string | null, coverVideoId: string | null, dim = false): string {
  const img = coverImage(coverUrl, coverVideoId); // 12/16: 위 함수로 (이전: 같은 식을 여기서 직접)
  if (!img) return "var(--tint-blue)";
  const shade = dim ? "linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), " : "";
  return `${shade}center / cover url("${img}"), var(--tint-blue)`;
}
