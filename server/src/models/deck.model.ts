// src/models/deck.model.ts
// 역할: 덱 "한 건"의 모양을 바꾸는 함수 모음 (DB 접속 · 검사 · 응답은 안 함)
//   - DB 한 줄(Tables<"decks">, snake_case) → 앱 모양(DeckData)
//   - 생성 · 수정 입력(camelCase) → DB insert / update 모양(snake_case)

import type {
  Tables,
  TablesInsert,
  TablesUpdate,
} from "../types/database.types";
import type {
  CreateDeckInput,
  DeckData,
  UpdateDeckInput,
} from "../types/deck.types";

// 1) DB → 앱: service가 조회 결과를 앱에 보내기 직전에 부름
//    예) return deckFromDatabase(data);   목록이면 data.map(deckFromDatabase)
export function deckFromDatabase(row: Tables<"decks">): DeckData {
  return {
    id: row.id,
    ownerId: row.owner_id, // snake_case → camelCase
    isSaved: row.is_saved, // "만든 덱 / 저장한 덱" 구분은 이걸로
    sourceDeckId: row.source_deck_id, // 출처. 원본이 지워지면 null
    title: row.title,
    description: row.description,
    isPublic: row.is_public,
    category: row.category,
    cardCount: row.card_count,
    coverUrl: row.cover_url, // null = 커버 이미지 없음
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    // tint 없음: 기능 취소, DB에서도 삭제함 (12/1 마이그레이션 drop_decks_tint)
  };
}

// 2) 앱 → DB (덱 생성)
//    ownerId는 앱이 아니라 토큰(req.auth.id)에서 받아 따로 넘김
//    예) await getSupabase().from("decks").insert(deckToInsert(input, ownerId))
export function deckToInsert(
  input: CreateDeckInput,
  ownerId: string,
): TablesInsert<"decks"> {
  return {
    owner_id: ownerId,
    title: input.title,
    description: input.description,
    is_public: input.isPublic,
    category: input.category,
    cover_url: input.coverUrl,
    // id · card_count · created_at · updated_at → DB DEFAULT가 채움
  };
}

// 3) 앱 → DB (덱 수정): 보낸 칸만 옮김
//    ✏️ 12/1: updated_at 갱신은 "규칙"이라 service로 옮김 (model은 모양만 바꿈)
//    service에서: .update({ ...deckToUpdate(input), updated_at: new Date().toISOString() })
export function deckToUpdate(input: UpdateDeckInput): TablesUpdate<"decks"> {
  const row: TablesUpdate<"decks"> = {};
  if (input.title !== undefined) row.title = input.title;
  if (input.description !== undefined) row.description = input.description;
  if (input.isPublic !== undefined) row.is_public = input.isPublic;
  if (input.category !== undefined) row.category = input.category;
  if (input.coverUrl !== undefined) row.cover_url = input.coverUrl;
  return row;
}
