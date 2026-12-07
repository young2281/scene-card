// lib/categories.ts — 덱 주제 5개 (서버 decks.service.ts의 CATEGORIES와 같은 값). 화면에 보일 이름을 붙임
// 12/4: 7개 → 5개로 묶음 (travel → daily, interview · podcast → talk)
export const CATEGORIES = [
  { value: "daily", label: "일상·여행" },
  { value: "movie", label: "영화·드라마" },
  { value: "business", label: "회의·비즈니스" },
  { value: "news", label: "뉴스·교양" },
  { value: "talk", label: "인터뷰·팟캐스트" },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];

// 12/7: 주제 값("movie") → 화면 이름("영화·드라마"). 없거나 모르는 값이면 undefined (덱 칸 주제 칩 · 저장소 머리말이 같이 씀)
export const categoryLabel = (v?: string | null) => CATEGORIES.find((c) => c.value === v)?.label;
