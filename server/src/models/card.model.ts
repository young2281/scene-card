// src/models/card.model.ts
// 역할: 카드 "한 건"의 모양을 바꾸는 함수 모음 (DB 접속 · 검사 · 응답은 안 함)
//   - DB 한 줄(Tables<"cards">, snake_case) → 앱 모양(CardData, camelCase)
//   - 저장 · 수정 입력 → DB insert / update 모양

import type {
  Tables,
  TablesInsert,
  TablesUpdate,
} from "../types/database.types";
import type {
  CardData,
  CreateCardInput,
  PublicCardData,
  UpdateCardInput,
  PhraseData,
} from "../types/card.types";

// 1) DB → 앱: service가 조회 결과를 앱에 보내기 직전에 부름
//    예) return cardFromDatabase(data);   목록이면 data.map(cardFromDatabase)
// row.card_phrases: 내 카드 목록처럼 select("*, card_phrases(text, occurrence)")로 같이 가져온 경우만 있음 (12/7)
//   (두 번째 인자를 두지 않음: data.map(cardFromDatabase)가 index를 두 번째로 넘겨서 섞일 수 있음)
export function cardFromDatabase(
  row: Tables<"cards"> & { card_phrases?: PhraseData[] },
): CardData {
  return {
    id: row.id,
    sourceCardId: row.source_card_id,
    videoId: row.video_id,
    original: row.original,
    translation: row.translation,
    memo: row.memo,
    startSeconds: row.start_seconds,
    endSeconds: row.end_seconds,
    easyStreak: row.easy_streak,
    lastRating: row.last_rating,
    intervalDays: row.interval_days,
    lastReviewedAt: row.last_reviewed_at, // null = 한 번도 복습 안 함
    nextReviewAt: row.next_review_at, // null = 새 카드
    createdAt: row.created_at,
    phrases: (row.card_phrases ?? []).map((p) => ({ text: p.text, occurrence: p.occurrence })), // 12/7 (없으면 [])
    // owner_id는 안 옮김: 카드는 항상 "내 카드"만 내려줌
  };
}

// 1-1) DB → 남에게 (공유 덱 화면): 공개해도 되는 칸만 옮김
//      쓰는 곳: decks.service getPublicDeck
//      row 타입: 이 함수가 읽는 칸만 있으면 됨 → cards(*) 결과 그대로 넣을 수 있음
export function publicCardFromDatabase(
  row: Pick<
    Tables<"cards">,
    "id" | "video_id" | "original" | "translation" | "start_seconds" | "end_seconds"
  >,
): PublicCardData {
  return {
    id: row.id,
    videoId: row.video_id, // ▶ 장면 재생은 클라이언트가 YouTube로 (videoId + start~end)
    original: row.original,
    translation: row.translation,
    startSeconds: row.start_seconds,
    endSeconds: row.end_seconds,
    // memo · 복습 상태는 안 옮김 (만든 사람의 개인 정보, EnglishCard도 memo 뺌)
  };
}

// 2) 앱 → DB (카드 저장)
//    ownerId는 앱이 아니라 토큰(req.auth.id)에서 받아 따로 넘김
//    deckId는 cards 칸이 아니라서 여기서 안 씀 → service가 deck_cards에 따로 insert
export function cardToInsert(
  input: CreateCardInput,
  ownerId: string,
): TablesInsert<"cards"> {
  return {
    owner_id: ownerId,
    video_id: input.videoId,
    original: input.original,
    translation: input.translation,
    memo: input.memo,
    start_seconds: input.startSeconds,
    end_seconds: input.endSeconds,
    // id · 복습 상태(easy_streak 등) · created_at → DB DEFAULT가 채움
  };
}

// 3) 앱 → DB (카드 수정): 보낸 칸만 옮김 (안 보낸 칸을 undefined로 덮어쓰지 않게)
export function cardToUpdate(input: UpdateCardInput): TablesUpdate<"cards"> {
  const row: TablesUpdate<"cards"> = {};
  if (input.original !== undefined) row.original = input.original;
  if (input.translation !== undefined) row.translation = input.translation;
  if (input.memo !== undefined) row.memo = input.memo;
  if (input.startSeconds !== undefined) row.start_seconds = input.startSeconds;
  if (input.endSeconds !== undefined) row.end_seconds = input.endSeconds;
  return row;
}
