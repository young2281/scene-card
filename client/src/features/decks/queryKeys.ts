// features/decks/queryKeys.ts — 덱 캐시 이름표
import type { PublicDeckQuery } from "./types";

export const deckKeys = {
  all: ["decks"] as const, // 내 덱 전부
  public: (q: PublicDeckQuery = {}) => ["public-decks", q] as const, // 공유 덱 목록 (검색 조건마다 따로 저장)
  publicOne: (id: string) => ["public-decks", id] as const, // 공유 덱 하나
};
