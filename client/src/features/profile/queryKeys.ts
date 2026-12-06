// features/profile/queryKeys.ts — 프로필 캐시 이름표
export const profileKeys = {
  me: ["profile", "me"] as const,
  stats: ["profile", "stats"] as const,
  users: ["profile", "users"] as const, // 관리자 화면 사용자 목록
};
