// features/explore/api.ts — 장면 둘러보기 서버 요청 (로그인 선택: 로그인했으면 apiClient가 토큰을 붙여서 내 카드는 빠짐)
import { apiClient } from "../../lib/apiClient";
import type { ScenePage, SceneQuery } from "./types";

export const fetchScenes = (q: SceneQuery) => {
  const qs = new URLSearchParams({ seed: q.seed, at: q.at, offset: String(q.offset) });
  if (q.category) qs.set("category", q.category); // "" = 전체
  return apiClient.get<ScenePage>(`/api/explore/scenes?${qs}`);
};
