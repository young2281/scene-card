// src/services/cards.service.ts
// 역할: 카드 기능의 실제 일 = 검사(utils/input) → 규칙 → DB(getSupabase) → model로 모양 변환 → return
//   에러는 HttpError를 throw → controller의 asyncHandler → errorHandler가 응답
//
// ⚠️ 카드 작업은 전부 .eq("owner_id", ownerId) → 빠지면 남의 카드를 보거나 고칠 수 있음 (OWASP API1)
//
// 카드 종류 (sourceCardId로 구분)
//   null = 익스텐션으로 내가 저장한 카드
//   숫자 = 공유 덱을 저장할 때 복사해 온 카드 (decks.service saveDeck이 만듦)
//
// 복습 상태 칸 (cards 테이블)
//   easy_streak      '기억함' 연속 횟수 (모름 · 헷갈림을 누르면 0으로)
//   interval_days    마지막에 정해진 복습 간격(일)
//   last_reviewed_at 마지막 복습 시각
//   next_review_at   다음 복습 시각. null = 새 카드 → 바로 복습 대상

import { getSupabase, throwDatabaseError } from "../config/supabase";
import {
  cardFromDatabase,
  cardToUpdate,
} from "../models/card.model";
import type { AppUser } from "../types/auth.types";
import type {
  CardData,
  CreateCardInput,
  PhraseData,
  ReviewCardData,
  ReviewResult,
  UpdateCardInput,
} from "../types/card.types";
import HttpError from "../utils/httpError";
import { startOfTodayKst } from "../utils/date";
import { nextReview, pickReviewCards, remainingToday } from "../utils/review";
import {
  numericId,
  objectBody,
  positiveInt,
  rating,
  seconds,
  textField,
  videoId,
} from "../utils/input";

// ═══════════════════════════════════════════
// ── 도우미 ── (이 파일 안에서만 쓰는 함수. export 안 함 → controller는 못 부름)
//    "내 카드인지" 확인 · 구간 검사
// ═══════════════════════════════════════════

// 내 카드인지 확인하고 한 줄 가져오기. 없는 카드든 남의 카드든 404 (decks의 getMyDeckRow와 같은 이유)
async function getMyCardRow(ownerId: string, cardId: number) {
  const { data, error } = await getSupabase()
    .from("cards")
    .select("*")
    .eq("id", cardId)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error) throwDatabaseError(error);
  if (!data) throw new HttpError(404, "카드를 찾을 수 없습니다.");
  return data;
}

// 시작 < 끝 인지 (장면 구간이 0초 이하이면 재생할 게 없음)
function checkRange(startSeconds: number, endSeconds: number) {
  if (endSeconds <= startSeconds)
    throw new HttpError(400, "endSeconds는 startSeconds보다 커야 합니다.");
  // 구간 최대 길이는 제한 안 둠 (12/2 결정)
}

// 복습 간격 계산(nextReview)은 utils/review.ts로 옮김 (12/2: DB 없이 테스트하기 쉽게)

// ═══════════════════════════════════════════
// ── 로그인 필요 (전부) ──
// ═══════════════════════════════════════════

// ── 1) 내 카드 전부 (저장소 화면) ──
export async function listMyCards(ownerId: string): Promise<CardData[]> {
  const { data, error } = await getSupabase()
    .from("cards")
    .select("*, card_phrases(text, occurrence)") // 12/7: 칠한 표현도 같은 요청 한 번에 (join, 추가 요청 X)
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false }); // 최근 저장순 (12/2 결정)
  if (error) throwDatabaseError(error);
  return (data ?? []).map(cardFromDatabase);
  // 페이지 나누기 · 검색 · "정리 안 된 카드" 필터는 클라이언트가 함 (12/2 결정)
  //   나중에 저장소가 느려지는 등 문제가 보이면 서버 방식(.range() + ?q=)을 만들어 비교해 보기
}

// ── 2) 오늘 복습할 카드 (대시보드 맨 위 ▶) ──
// 우선순위 규칙은 utils/review.ts의 pickReviewCards (12/2 결정: 어려움 → 새 카드 → 중간 → 쉬움)
// 여기(DB)는 "복습할 때가 된 카드"만 가져옴: 새 카드(next_review_at null) + 복습 시각이 지난 카드
// 내 카드 전체에서만 고름. 덱별 복습(?deckId=)은 안 만듦 (12/2 결정)
//   이유: "우선순위로 카드를 모아서 준다"는 앱 목표와 안 맞고, 덱 안 ▶는 덱 카드 전부로 학습 (GET /api/decks/:id/cards)
export async function listReviewQueue(user: AppUser): Promise<ReviewCardData[]> {
  const now = new Date();
  const db = getSupabase();

  // ① 오늘(한국 자정부터) 이미 복습한 수 → dailyLimit에서 빼기 (12/2 결정)
  //    review_logs는 평가할 때마다 한 줄씩 생김. 카드를 지워도 기록은 남아서(card_delete_rules) 같이 셈
  //    count: "exact", head: true = 줄은 안 받고 개수만 받음
  const done = await db
    .from("review_logs")
    .select("*", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .gte("reviewed_at", startOfTodayKst(now).toISOString());
  if (done.error) throwDatabaseError(done.error);
  const remaining = remainingToday(user.dailyLimit, done.count ?? 0);
  if (remaining === 0) return []; // 오늘 할당량 끝 → 다음 날 한국 자정이 지나면 다시 나옴

  // ② 복습할 때가 된 카드: 새 카드 OR 복습 시각이 지난 카드
  const { data, error } = await db
    .from("cards")
    .select("*, card_phrases(text, occurrence)") // 12/7: 복습 화면에도 형광펜 (같은 요청 안 join)
    .eq("owner_id", user.id)
    .or(`next_review_at.is.null,next_review_at.lte.${now.toISOString()}`);
  if (error) throwDatabaseError(error);

  // ③ 우선순위대로 줄 세워서 남은 장수만큼 (utils/review.ts)
  const picked = pickReviewCards(data ?? [], remaining);

  // 평가 버튼 아래 "N일 뒤"를 보여 주려고 1·2·3을 눌렀을 때의 간격을 미리 계산
  return picked.map((row) => ({
    ...cardFromDatabase(row),
    nextDays: [
      nextReview(1, row.easy_streak, user).intervalDays,
      nextReview(2, row.easy_streak, user).intervalDays,
      nextReview(3, row.easy_streak, user).intervalDays,
    ] as [number, number, number],
  }));
}

// ── 3) 카드 저장 (익스텐션 "저장" 버튼) ──
// body: { videoId, original, translation?, memo?, startSeconds?, endSeconds, deckId?, phrases? }
export async function createCard(
  ownerId: string,
  body: unknown,
): Promise<CardData> {
  const b = objectBody(body);
  const input: CreateCardInput = {
    videoId: videoId(b.videoId), // 필수
    original: textField(b.original, "original", true, 500), // 필수. 최대 500자 (12/2 결정: 유지)
    translation: textField(b.translation, "translation", false, 500), // 없으면 ""
    memo: textField(b.memo, "memo", false, 1000), // 없으면 ""
    startSeconds: b.startSeconds === undefined ? 0 : seconds(b.startSeconds, "startSeconds"),
    endSeconds: seconds(b.endSeconds, "endSeconds"), // 필수 (없으면 400, 12/1 결정)
    deckId:
      b.deckId === undefined || b.deckId === null
        ? null
        : positiveInt(b.deckId, "deckId"),
    phrases: [], // 아래에서 original 기준으로 검사해서 채움
  };
  checkRange(input.startSeconds, input.endSeconds);
  input.phrases = phrasesField(b.phrases, input.original); // 12/7 형광펜 (없으면 []) · 틀리면 400, 아무것도 안 저장

  // 같은 장면(같은 videoId + 같은 구간)을 또 저장해도 막지 않음 → 카드가 하나 더 생김 (12/2 결정)

  // 카드 저장 + 덱 넣기를 DB 함수 하나로 → 한 트랜잭션 (12/2 결정, 마이그레이션 create_card_function)
  //   함수 안에서: ① 내 덱인지 확인(+잠금) ② 카드 insert ③ 덱 맨 뒤 position으로 연결 + 덱 updated_at
  //   어디서든 실패하면 전부 취소 → "에러 = 아무것도 저장 안 됨"이 DB 수준에서 보장됨
  //   남의 덱 · 없는 덱 → DECK_NOT_FOUND → 404 (config/supabase.ts)
  const { data, error } = await getSupabase().rpc("scenecard_create_card", {
    p_owner_id: ownerId,
    p_video_id: input.videoId,
    p_original: input.original,
    p_translation: input.translation,
    p_memo: input.memo,
    p_start_seconds: input.startSeconds,
    p_end_seconds: input.endSeconds,
    ...(input.deckId !== null ? { p_deck_id: input.deckId } : {}), // 없으면 안 보냄 → DB 기본값 null
    // 12/7: 칠한 표현도 같은 트랜잭션에서 저장 (한 번 호출). Json 칸이라 평범한 객체로 바꿔서 넘김
    ...(input.phrases.length
      ? { p_phrases: input.phrases.map((p) => ({ text: p.text, occurrence: p.occurrence })) }
      : {}),
  });
  if (error) throwDatabaseError(error);
  const card = data![0]; // setof라 배열로 옴 → 첫 줄

  return { ...cardFromDatabase(card), phrases: input.phrases }; // 12/7: 방금 저장한 표현을 바로 붙임 (다시 읽지 않음)
}

// 형광펜 칠한 표현 검사 (12/7): [{ text, occurrence? }]
//   위치가 아니라 표현 글자 그대로 저장 → 보여 줄 때 문장에서 다시 찾음 (문장을 고쳐도 안 틀어짐)
//   ① 최대 30개 ② 공백 정리 · 1~200자 ③ 문장(original)에서 실제로 찾아지는지 (대소문자 무시, occurrence번째)
//   ④ 같은 표현 · 같은 occurrence는 한 번만 (DB unique와 같은 기준) → 못 찾으면 400
const MAX_PHRASES = 30;
function phrasesField(value: unknown, original: string): PhraseData[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_PHRASES)
    throw new HttpError(400, `'phrases'는 ${MAX_PHRASES}개 이하 배열이어야 합니다.`);
  const lower = original.toLowerCase();
  const seen = new Set<string>();
  const out: PhraseData[] = [];
  for (const v of value) {
    const o = objectBody(v);
    const text = textField(o.text, "phrases.text", true, 200).replace(/\s+/g, " ").trim();
    const occurrence = o.occurrence === undefined ? 0 : Number(o.occurrence);
    if (!text || !Number.isInteger(occurrence) || occurrence < 0)
      throw new HttpError(400, "'phrases' 값이 올바르지 않습니다.");
    if (nthIndexOf(lower, text.toLowerCase(), occurrence) < 0)
      throw new HttpError(400, `'${text}'를 문장에서 찾을 수 없습니다.`);
    const key = `${text.toLowerCase()}#${occurrence}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text, occurrence });
  }
  return out;
}
// 문장에서 n번째(0부터) 나오는 자리, 없으면 -1 (겹치지 않게 셈)
function nthIndexOf(haystack: string, needle: string, n: number): number {
  let at = -1;
  for (let i = 0; i <= n; i++) {
    at = haystack.indexOf(needle, at < 0 ? 0 : at + needle.length);
    if (at < 0) return -1;
  }
  return at;
}

// ── 4) 카드 수정 (보낸 칸만) ──
// videoId · deckId는 못 바꿈 (UpdateCardInput에 없음). 복습 상태도 여기서 못 바꿈 → 평가로만
export async function updateCard(
  ownerId: string,
  idParam: string,
  body: unknown,
): Promise<CardData> {
  const cardId = numericId(idParam);
  const row = await getMyCardRow(ownerId, cardId);

  const b = objectBody(body);
  const input: UpdateCardInput = {};
  if (b.original !== undefined) input.original = textField(b.original, "original", true, 500);
  if (b.translation !== undefined) input.translation = textField(b.translation, "translation", false, 500);
  if (b.memo !== undefined) input.memo = textField(b.memo, "memo", false, 1000);
  if (b.startSeconds !== undefined) input.startSeconds = seconds(b.startSeconds, "startSeconds");
  if (b.endSeconds !== undefined) input.endSeconds = seconds(b.endSeconds, "endSeconds");
  if (Object.keys(input).length === 0)
    throw new HttpError(400, "수정할 값을 하나 이상 보내세요.");

  // 한쪽만 보내도 구간 검사: 안 보낸 쪽은 지금 DB 값으로
  checkRange(
    input.startSeconds ?? row.start_seconds,
    input.endSeconds ?? row.end_seconds,
  );

  const { data, error } = await getSupabase()
    .from("cards")
    .update(cardToUpdate(input))
    .eq("id", cardId)
    .eq("owner_id", ownerId)
    .select("*")
    .single();
  if (error) throwDatabaseError(error);
  return cardFromDatabase(data!);
  // cards에는 updated_at 칸 없음: "최근 수정순"은 지금 필요 없어서 안 만듦 (12/2 결정)
}

// ── 5) 카드 삭제 ──
// 카드를 지우면 (12/2 결정, 마이그레이션 card_delete_rules)
//   덱-카드 연결(deck_cards) → 같이 지워짐 (cascade). 덱 card_count는 트리거가 자동 -1
//   복습 기록(review_logs)   → 남음 (set null). card_id만 null → 히트맵 · 연속 학습일이 줄지 않음
export async function deleteCard(
  ownerId: string,
  idParam: string,
): Promise<void> {
  const cardId = numericId(idParam);
  await getMyCardRow(ownerId, cardId); // 없거나 남의 카드면 404
  const { error } = await getSupabase()
    .from("cards")
    .delete()
    .eq("id", cardId)
    .eq("owner_id", ownerId);
  if (error) throwDatabaseError(error);
}

// ── 6) 복습 평가 저장 ──
// body: { rating: 1 | 2 | 3 } → 카드 복습 상태 갱신 + review_logs에 기록 한 줄
export async function reviewCard(
  user: AppUser,
  idParam: string,
  body: unknown,
): Promise<ReviewResult> {
  const cardId = numericId(idParam);
  const r = rating(objectBody(body).rating);
  const row = await getMyCardRow(user.id, cardId); // 남의 카드면 404 (남의 공유 덱 카드는 저장 안 됨)

  const now = new Date();
  const next = nextReview(r, row.easy_streak, user, now);
  const db = getSupabase();

  // 카드 갱신 + 복습 기록 추가를 DB 함수 하나로 → 한 트랜잭션 (12/2 결정)
  //   둘 중 하나라도 실패하면 둘 다 취소됨 (마이그레이션 review_card_function)
  const { data, error } = await db.rpc("scenecard_review_card", {
    p_owner_id: user.id,
    p_card_id: cardId,
    p_rating: r,
    p_easy_streak: next.easyStreak,
    p_interval_days: next.intervalDays,
    p_reviewed_at: now.toISOString(),
    p_next_review_at: next.nextReviewAt.toISOString(),
  });
  if (error) throwDatabaseError(error); // CARD_NOT_FOUND → 404

  return {
    card: cardFromDatabase(data![0]), // setof라 배열로 옴 → 첫 줄
    intervalDays: next.intervalDays,
    nextReviewAt: next.nextReviewAt.toISOString(),
  };
}
