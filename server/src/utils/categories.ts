// src/utils/categories.ts — 덱 주제(카테고리) 목록 + 검사 (12/6: decks.service에서 옮김, explore.service도 씀)
// 12/4 결정: 7개 → 5개로 묶음 (일상·여행 / 영화·드라마 / 회의·비즈니스 / 뉴스·교양 / 인터뷰·팟캐스트)
//   travel → daily, interview · podcast → talk 로 옮김 (supabase/migrations/20261204090000_categories_five.sql)
import HttpError from "./httpError";
import { textField } from "./input";

export const CATEGORIES = [
  "daily", // 일상·여행
  "movie", // 영화·드라마
  "business", // 회의·비즈니스
  "news", // 뉴스·교양
  "talk", // 인터뷰·팟캐스트
];

// 없으면 "" (= 전체 / 안 고름), 목록에 없는 값이면 400
export function parseCategory(value: unknown): string {
  const v = textField(value, "category");
  if (v && !CATEGORIES.includes(v))
    throw new HttpError(400, "카테고리가 올바르지 않습니다.");
  return v;
}
