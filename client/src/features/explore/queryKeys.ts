// features/explore/queryKeys.ts — 장면 둘러보기 캐시 이름표
// viewer: 로그인한 사람 id (내 카드를 빼서 결과가 달라짐 → 로그인 · 로그아웃이 바뀌면 따로 받음)
export const exploreKeys = {
  scenes: (q: { category: string; seed: string; at: string; viewer: string | null }) => ["explore-scenes", q] as const,
};
