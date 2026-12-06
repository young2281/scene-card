// src/services/explore.service.ts — 장면 둘러보기 피드 (12/6)
// 역할: 입력 검사 → DB 함수 explore_scenes → 응답 모양으로 바꾸기
// 순서는 DB 함수가 정함 (최신 · 인기 쪽으로 기운 랜덤, 같은 seed · at이면 같은 순서)
//   마이그레이션 20261206140000_explore_scenes.sql 참고
//   seed: 웹이 새로고침마다 새로 만드는 난수 씨앗 · at: 첫 요청 시각 → 무한 스크롤 동안 둘 다 그대로 넘김
import { getSupabase, throwDatabaseError } from "../config/supabase";
import type { ScenePage, SceneItem } from "../types/explore.types";
import { parseCategory } from "../utils/categories";
import HttpError from "../utils/httpError";
import { objectBody } from "../utils/input";

const PAGE = 12; // 한 번에 12칸
const MAX_OFFSET = 1000; // 이상하게 큰 offset으로 DB를 오래 돌리지 않게

export async function listScenes(query: unknown, viewerId?: string): Promise<ScenePage> {
  const q = objectBody(query ?? {});
  const seed = String(q.seed ?? "");
  if (!/^[a-z0-9]{4,32}$/i.test(seed)) throw new HttpError(400, "seed가 올바르지 않습니다.");
  const at = new Date(String(q.at ?? ""));
  if (Number.isNaN(at.getTime())) throw new HttpError(400, "at이 올바르지 않습니다.");
  const now = new Date();
  const atIso = (at > now ? now : at).toISOString(); // 미래 시각은 지금으로
  const offset = Math.min(Math.max(Math.floor(Number(q.offset)) || 0, 0), MAX_OFFSET);
  const category = parseCategory(q.category); // 없으면 "" → 전체

  const { data, error } = await getSupabase().rpc("explore_scenes", {
    p_seed: seed,
    p_at: atIso,
    p_viewer: viewerId, // 손님이면 undefined → 내 카드 빼기 안 함
    p_category: category || undefined,
    p_offset: offset,
    p_limit: PAGE + 1, // 1개 더 받아서 다음 페이지가 있는지 앎
  });
  if (error) throwDatabaseError(error);
  const rows = data ?? [];
  const scenes: SceneItem[] = rows.slice(0, PAGE).map((r) => ({
    cardId: r.card_id,
    deckId: r.deck_id,
    videoId: r.video_id,
    original: r.original,
    startSeconds: r.start_seconds,
    endSeconds: r.end_seconds,
    deckTitle: r.deck_title,
    owner: r.owner_name !== null ? { name: r.owner_name, avatar: r.owner_avatar ?? "" } : null,
  }));
  return { scenes, nextOffset: rows.length > PAGE ? offset + PAGE : null };
}
