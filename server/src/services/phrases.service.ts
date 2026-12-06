// src/services/phrases.service.ts — 단어장 (형광펜으로 칠한 표현) (12/7)
// 역할: 검사 → DB(card_phrases) → 응답 모양. 표현 저장은 카드 저장(cards.service createCard)이 같이 함
//   ⚠️ 전부 .eq("owner_id", ownerId) → 남의 표현은 못 보고 못 고침 (secret 키라 RLS 대신 서버가 거름)
// 뜻(meaning)은 "필요할 때 한꺼번에" (12/7 결정): 단어장이 뜻 빈 표현 id를 모아 보내면 AI 한 번 → update 동시에
import { getSupabase, throwDatabaseError } from "../config/supabase";
import type { WordItem } from "../types/phrase.types";
import HttpError from "../utils/httpError";
import { numericId, objectBody, positiveInt, textField } from "../utils/input";
import { explainPhrases } from "./translate.service";

const LIST_LIMIT = 500; // 단어장 최근 500개 (많아지면 페이지 나누기)
const MAX_BATCH = 40; // 뜻을 한 번에 묻는 개수 (프롬프트 길이 · 응답 시간 조절)

// ── 1) 내 단어장: 최근 칠한 순 + 그 카드(문장 · 영상 · 구간)를 join으로 한 번에 ──
export async function listPhrases(ownerId: string): Promise<WordItem[]> {
  const { data, error } = await getSupabase()
    .from("card_phrases")
    .select("id, text, occurrence, meaning, created_at, cards(id, video_id, original, translation, start_seconds, end_seconds)")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throwDatabaseError(error);
  return (data ?? []).map((r) => ({
    id: r.id,
    text: r.text,
    occurrence: r.occurrence,
    meaning: r.meaning,
    createdAt: r.created_at,
    card: r.cards
      ? {
          id: r.cards.id,
          videoId: r.cards.video_id,
          original: r.cards.original,
          translation: r.cards.translation,
          startSeconds: r.cards.start_seconds,
          endSeconds: r.cards.end_seconds,
        }
      : null,
  }));
}

// ── 2) 뜻 채우기: { ids: [1, 2, …] } → 내 것 · 아직 뜻 빈 것만 → AI 한 번 → update 동시에 ──
// 돌려줌: [{ id, meaning }] (AI가 못 준 칸은 "" → 다음에 다시)
export async function fillMeanings(ownerId: string, body: unknown): Promise<{ id: number; meaning: string }[]> {
  const b = objectBody(body);
  if (!Array.isArray(b.ids) || b.ids.length === 0 || b.ids.length > MAX_BATCH)
    throw new HttpError(400, `'ids'는 1~${MAX_BATCH}개 배열이어야 합니다.`);
  const ids = [...new Set(b.ids.map((v) => positiveInt(v, "ids")))];

  const db = getSupabase();
  const { data, error } = await db
    .from("card_phrases")
    .select("id, text, cards(original)")
    .eq("owner_id", ownerId)
    .eq("meaning", "") // 이미 뜻 있는 건 다시 안 물어봄
    .in("id", ids);
  if (error) throwDatabaseError(error);
  const rows = data ?? [];
  if (!rows.length) return [];

  // "이 문장에서의 뜻" → 문장도 같이 보냄
  const meanings = await explainPhrases(rows.map((r) => ({ phrase: r.text, sentence: r.cards?.original ?? "" })));
  const filled = rows
    .map((r, i) => ({ id: r.id, meaning: meanings[i] ?? "" }))
    .filter((r) => r.meaning); // 빈 뜻은 저장 안 함 (다음에 다시 채움)
  if (filled.length) {
    // ✏️ 12/7: id는 DB가 만드는 칸이라 upsert 불가 → 한 줄씩 update를 동시에 (기다리는 시간 ≈ 요청 한 번)
    const results = await Promise.all(
      filled.map((r) => db.from("card_phrases").update({ meaning: r.meaning }).eq("id", r.id).eq("owner_id", ownerId)),
    );
    const failed = results.find((x) => x.error);
    if (failed?.error) throwDatabaseError(failed.error);
  }
  return filled.map(({ id, meaning }) => ({ id, meaning }));
}

// ── 3) 뜻 직접 고치기 (AI가 틀렸을 때): { meaning } ──
export async function updatePhrase(ownerId: string, idParam: string, body: unknown): Promise<{ id: number; meaning: string }> {
  const id = numericId(idParam);
  const meaning = textField(objectBody(body).meaning, "meaning", false, 100).trim();
  const { data, error } = await getSupabase()
    .from("card_phrases")
    .update({ meaning })
    .eq("id", id)
    .eq("owner_id", ownerId)
    .select("id, meaning")
    .maybeSingle();
  if (error) throwDatabaseError(error);
  if (!data) throw new HttpError(404, "표현을 찾을 수 없습니다.");
  return data;
}

// ── 4) 단어장에서 빼기 (카드 문장의 형광펜도 같이 사라짐) ──
export async function deletePhrase(ownerId: string, idParam: string): Promise<void> {
  const id = numericId(idParam);
  const { data, error } = await getSupabase()
    .from("card_phrases")
    .delete()
    .eq("id", id)
    .eq("owner_id", ownerId)
    .select("id");
  if (error) throwDatabaseError(error);
  if (!data?.length) throw new HttpError(404, "표현을 찾을 수 없습니다.");
}
