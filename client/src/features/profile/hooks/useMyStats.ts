// features/profile/hooks/useMyStats.ts — 별 · 연속 학습일 · 히트맵 등 통계
import { useQuery } from "@tanstack/react-query";
import { fetchMyStats } from "../api/profile";
import { profileKeys } from "../queryKeys";

export const useMyStats = (enabled = true) => useQuery({ queryKey: profileKeys.stats, queryFn: fetchMyStats, enabled }); // enabled: 로그아웃이면 false
