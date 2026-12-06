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
