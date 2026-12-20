// src/services/decks.service.ts
// 역할: 덱 기능의 실제 일 = 검사(utils/input) → 규칙 → DB(getSupabase) → model로 모양 변환 → return
//   에러는 HttpError를 throw → controller의 asyncHandler → errorHandler가 응답
//
// 꼭 지킬 두 가지
//   ⚠️ "내 덱" 작업은 전부 .eq("owner_id", ownerId) → 빠지면 남의 덱을 보거나 고칠 수 있음 (OWASP API1)
//   ⚠️ "공유 덱" 조회는 전부 .eq("is_public", true) → secret 키는 RLS를 무시해서 서버가 직접 걸러야 함
//
// 덱 종류 (is_saved로 구분, 12/2 결정)
//   is_saved false = 내가 만든 덱 (원본)
//   is_saved true  = 공유 덱을 저장한 덱(복사본). 클라이언트는 isSaved로 "만든 덱 / 저장한 덱" 탭을 나눔
//   source_deck_id = 출처(원본 덱 id). 원본이 살아 있는 동안만 의미 있음 → 원본이 지워지면 null
//     쓰는 곳: 같은 덱 두 번 저장 막기, (나중에) 저장 수 세기
//   저장한 덱도 저장한 뒤엔 완전히 내 덱 → 수정 · 삭제 가능 (12/1 결정)
//
// 덱 표지 (12/1 결정)
//   null       = 표지 없음 → 클라이언트가 첫 카드 영상 썸네일을 보여 줌
//   주소 문자열 = 서버가 Storage("Deck Cover" 버킷)에 올린 이미지의 공개 주소 (파일 이름에 랜덤값 포함)
//   표지는 createDeck/updateDeck으로 못 바꿈. PUT/DELETE /api/decks/:id/cover 로만 (10, 11번)
//
// card_count는 DB 트리거가 자동 계산 (12/2 결정, 마이그레이션 deck_card_count_trigger)
//   deck_cards에 넣기 · 빼기 · 카드 삭제(cascade)가 일어나면 DB가 알아서 다시 셈 → service는 card_count를 안 건드림
//
// 파일 순서: 도우미 → 로그인 필요 없음(1~2) → 로그인 필요(3~11)

import { randomUUID } from "node:crypto";
import { getSupabase, throwDatabaseError } from "../config/supabase";
import { cardFromDatabase, publicCardFromDatabase } from "../models/card.model";
import {
  deckFromDatabase,
  deckToInsert,
  deckToUpdate,
} from "../models/deck.model";
import { publicProfileFromDatabase } from "../models/profile.model";
import type { CardData } from "../types/card.types";
import type {
  CreateDeckInput,
  DeckData,
  UpdateDeckInput,
} from "../types/deck.types";
import { parseCategory as category } from "../utils/categories";
import HttpError from "../utils/httpError";
import { imageUploadOptions } from "../utils/upload"; // 12/16: 캐시 1년 옵션
import {
  booleanField,
  imageFile,
  numericId,
  objectBody,
  positiveInt,
  textField,
} from "../utils/input";

// ═══════════════════════════════════════════
// ── 도우미 ── (이 파일 안에서만 쓰는 함수. export 안 함 → controller는 못 부름)
//    카테고리 검사 · 표지 경로 · 저장 수 세기 · "내 덱인지" 확인
// ═══════════════════════════════════════════

// 카테고리 검사는 utils/categories.ts (12/6: 장면 둘러보기도 같이 써서 옮김)

// 표지 이미지 (Storage)
const COVER_BUCKET = "Deck Cover"; // EnglishCard 때 만든 Storage 버킷 재사용 (Public 켜야 getPublicUrl 주소가 열림)
// Storage 안 파일 위치: "주인id/덱id-랜덤값" (12/2 결정)
//   버킷이 public이라 주소만 알면 누구나 열 수 있음 → 주인id · 덱id만으로 주소를 만들 수 있으면
//   남의 비공개 덱 표지도 열어 볼 수 있음. 랜덤값을 섞으면 주소를 추측할 수 없음
//   올릴 때마다 새 이름 → 새 주소라서 브라우저가 옛 이미지(캐시)를 보여 줄 일도 없음
function newCoverPath(ownerId: string, deckId: number): string {
  return `${ownerId}/${deckId}-${randomUUID()}`;
}

// 공개 주소 만들기 (DB cover_url에 저장하는 값)
function coverPublicUrl(path: string): string {
  return getSupabase().storage.from(COVER_BUCKET).getPublicUrl(path).data
    .publicUrl;
}

// 공개 주소 → Storage 안 파일 위치 (지우기 · 복사할 때 필요)
// 우리 버킷 주소가 아니면(예전 외부 링크 등) null
function coverPathFromUrl(url: string | null): string | null {
  if (!url) return null;
  const prefix = coverPublicUrl(""); // ".../object/public/<버킷>/" 까지
  if (!url.startsWith(prefix)) return null;
  return decodeURIComponent(url.slice(prefix.length).split("?")[0]);
}

// 12/6: 저장 수는 decks.save_count (트리거가 저장할 때마다 +1, 복사본을 지워도 안 줄어듦 — 마이그레이션 20261206130000)
//   예전 countSaves(복사본 개수 세기)는 지우면 줄어들고 매번 세야 해서 교체
// 최근 7일 저장 수 = deck_save_events에서 7일 안의 줄 개수 (인기순 정렬용)
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
async function countWeeklySaves(deckIds: number[]): Promise<Map<number, number>> {
  const weekly = new Map<number, number>();
  if (deckIds.length === 0) return weekly; // 빈 배열로 .in()을 부르지 않게
  const since = new Date(Date.now() - WEEK_MS).toISOString();
  const { data, error } = await getSupabase()
    .from("deck_save_events")
    .select("deck_id")
    .in("deck_id", deckIds)
    .gte("created_at", since); // (deck_id, created_at) 인덱스를 탐
  if (error) throwDatabaseError(error);
  for (const r of data ?? []) weekly.set(r.deck_id, (weekly.get(r.deck_id) ?? 0) + 1);
  return weekly;
}

// 내 덱인지 확인하고 한 줄 가져오기 (수정 · 삭제 · 카드 보기/교체 전에 공통으로 씀)
// 없는 덱이든 남의 덱이든 둘 다 404 → "남의 덱이 거기 있다"는 사실도 안 알려 줌 (403이면 존재가 드러남)
async function getMyDeckRow(ownerId: string, deckId: number) {
  const { data, error } = await getSupabase()
    .from("decks")
    .select("*")
    .eq("id", deckId)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error) throwDatabaseError(error);
  if (!data) throw new HttpError(404, "덱을 찾을 수 없습니다.");
  return data;
}

// ═══════════════════════════════════════════
// ── 로그인 필요 없음 ── (routes에서 router.use(isAuthenticated) 위)
//    ownerId를 안 받음 → 공개 덱만 (is_public = true)
//    응답의 deck.ownerId(uuid)는 공개해도 둠 (12/2 결정)
//      uuid만으로는 계정에 접근할 수 없고, 클라이언트의 "내 덱인지" 판단 · saveDeck의 "내 덱 저장 금지" 검사에 씀
//    만든 사람 정보는 publicProfileFromDatabase로 name · avatar만 (이메일 등은 안 보냄)
// ═══════════════════════════════════════════

// ── 1) 공유 덱 목록 (대시보드) ──
// ?category=daily  주제 필터 (DB 조건)
// ?q=hello         검색: 제목 · 만든 사람 이름 · 대표 문장(첫 카드 원문) (12/2 결정: 셋 다)
// ?sort=recent     최근 수정순. 없으면 인기순 = 저장 수 많은 순, 같으면 최근 수정순
// 페이지 나누기는 안 함. 공유 덱이 수백 개를 넘으면 그때 .range()로 나누기
//
// 방식: 조건에 맞는 공개 덱을 전부 가져온 뒤, 검색 · 정렬은 서버(JS)에서
//   이유: 검색할 칸이 덱 · 프로필 · 카드 세 테이블에 나뉘어 있어서 DB 조건 하나로 쓰기 어렵고,
//         저장 수도 따로 세야 해서 DB의 .order()로 정렬할 수 없음
export async function listPublicDecks(query: unknown) {
  const q = (query ?? {}) as Record<string, unknown>; // req.query 값은 string | string[] | undefined
  const cat =
    typeof q.category === "string" && q.category ? category(q.category) : "";
  const needle =
    typeof q.q === "string" ? q.q.trim().toLowerCase().slice(0, 100) : "";
  const sort = q.sort === "recent" ? "recent" : "popular";

  let req = getSupabase()
    .from("decks")
    // 만든 사람은 공개해도 되는 두 칸만 + 대표 문장 · 썸네일용으로 카드의 원문 · 영상 id만
    .select(
      "*, profiles(name, avatar), deck_cards(position, cards(original, video_id))",
    )
    .eq("is_public", true)
    .eq("is_saved", false) // 원본만 (저장한 덱은 공개 금지라 원래 안 나오지만 한 번 더)
    .gt("card_count", 0) // 빈 덱은 보여 줄 게 없음 (card_count는 트리거가 정확히 유지)
    .order("updated_at", { ascending: false }); // 기본 순서 = 최근 수정순
  if (cat) req = req.eq("category", cat);

  const { data, error } = await req;
  if (error) throwDatabaseError(error);
  const rows = data ?? [];
  const weekly = sort === "popular" ? await countWeeklySaves(rows.map((r) => r.id)) : new Map<number, number>(); // 인기순일 때만 셈

  const list = rows.map((r) => {
    // 첫 카드 = 덱 안 position이 가장 작은 카드
    const first =
      [...(r.deck_cards ?? [])]
        .sort((a, b) => a.position - b.position)
        .find((l) => l.cards)?.cards ?? null;
    return {
      deck: deckFromDatabase(r),
      owner: r.profiles ? publicProfileFromDatabase(r.profiles) : null, // ProfileData 아님! (이메일 등 노출 방지)
      saves: r.save_count, // 전체 저장 수 (지워도 안 줄어듦)
      weeklySaves: weekly.get(r.id) ?? 0, // 최근 7일 저장 수 (인기순 정렬 기준)
      sampleSentence: first?.original ?? "", // 카드 위에 얹는 대표 문장
      coverVideoId: first?.video_id ?? null, // 표지가 없을 때 이 영상 썸네일을 보여 줌
    };
  });

  // 검색: 소문자로 바꿔서 "포함하는지" (Hello / hello 둘 다 찾음)
  const found = needle
    ? list.filter((d) =>
        [d.deck.title, d.owner?.name ?? "", d.sampleSentence].some((text) =>
          text.toLowerCase().includes(needle),
        ),
      )
    : list;

  // 인기순 (12/6 결정): 최근 7일 저장 수 → 같으면 전체 저장 수 → 같으면 원래 순서(최근 수정순, sort는 같은 값끼리 순서 유지)
  //   이번 주 저장이 0인 덱이 많아도 전체 저장 수로 순서가 정해져서 빈 칸이 안 생김
  if (sort === "popular")
    found.sort((a, b) => b.weeklySaves - a.weeklySaves || b.saves - a.saves);
  return found;
}

// ── 2) 공유 덱 하나 + 카드 (공유 덱 화면 + 덱 안 ▶ 체험 학습) ──
export async function getPublicDeck(idParam: string) {
  const deckId = numericId(idParam);
  const { data, error } = await getSupabase()
    .from("decks")
    .select("*, profiles(name, avatar), deck_cards(position, cards(*))")
    .eq("id", deckId)
    .eq("is_public", true)
    .eq("is_saved", false)
    .maybeSingle();
  if (error) throwDatabaseError(error);
  if (!data) throw new HttpError(404, "덱을 찾을 수 없습니다."); // 비공개 덱도 404 (있다는 사실도 숨김)

  const cards = [...(data.deck_cards ?? [])]
    .sort((a, b) => a.position - b.position)
    .flatMap((l) => (l.cards ? [l.cards] : []))
    .map(publicCardFromDatabase); // 공개해도 되는 칸만 (memo · 복습 상태 빠짐)

  return {
    deck: deckFromDatabase(data),
    owner: data.profiles ? publicProfileFromDatabase(data.profiles) : null,
    saves: data.save_count, // 공유 덱 화면 "저장 N" (전체 저장 수, 12/6: save_count 칸)
    cards,
  };
}

// ═══════════════════════════════════════════
// ── 로그인 필요 ── (routes에서 router.use(isAuthenticated) 아래)
//    ownerId = req.auth.id → "내 덱" 작업은 전부 .eq("owner_id", ownerId)
// ═══════════════════════════════════════════

// ── 3) 내 덱 목록 (대시보드 "내 덱", 익스텐션 덱 고르기) ──
// 만든 덱 + 저장한 덱(복사본) 둘 다 나옴 → 클라이언트가 sourceDeckId로 나눠 보여 줌
export async function listMyDecks(ownerId: string) {
  const { data, error } = await getSupabase()
    .from("decks")
    .select("*, deck_cards(card_id, position, cards(video_id))") // card_id: cardIds용 / cards.video_id: 표지 없을 때 썸네일
    .eq("owner_id", ownerId)
    .order("updated_at", { ascending: false }); // 최근 수정순 (12/2 결정)
  if (error) throwDatabaseError(error);
  return (data ?? []).map((r) => {
    const links = [...(r.deck_cards ?? [])].sort(
      (a, b) => a.position - b.position,
    ); // 덱 안 순서대로
    const first = links.find((l) => l.cards)?.cards ?? null;
    return {
      deck: deckFromDatabase(r), // deck.isSaved로 "만든 덱 / 저장한 덱" 탭을 나눔
      coverVideoId: first?.video_id ?? null, // 표지(coverUrl)가 없을 때 이 영상 썸네일을 보여 줌
      // 이 덱에 든 카드 id (덱 안 순서). DB 칸이 아니라 deck_cards를 읽어 응답에 붙이는 값 (12/2 결정: 옵션 A)
      //   클라이언트: 모든 덱의 cardIds에 없는 내 카드 = "정리 안 된 카드", 뒤집으면 카드 → 덱 이름도 앎
      cardIds: links.map((l) => l.card_id),
    };
  });
}

// ── 4) 덱 만들기 ──
export async function createDeck(
  ownerId: string,
  body: unknown,
): Promise<DeckData> {
  const b = objectBody(body);
  const input: CreateDeckInput = {
    title: textField(b.title, "title", true, 100), // 필수
    description: textField(b.description, "description", false, 1000), // 없으면 ""
    isPublic: booleanField(b.isPublic, "isPublic"), // 없으면 false (만들 때는 기본 비공개)
    category: category(b.category),
    coverUrl: null, // 표지는 덱을 만든 뒤 PUT /:id/cover로 올림 (보낸 coverUrl은 무시)
  };
  // 12/9: 만들 때도 수정과 같은 규칙 (공개 덱은 주제 필수) — 그동안은 PATCH에서만 막았음
  if (input.isPublic && !input.category)
    throw new HttpError(400, "공개하려면 주제를 골라 주세요.");
  const { data, error } = await getSupabase()
    .from("decks")
    .insert(deckToInsert(input, ownerId))
    .select("*")
    .single();
  if (error) throwDatabaseError(error);
  return deckFromDatabase(data!);
}

// ── 5) 내 덱 수정 (보낸 칸만) ──
export async function updateDeck(
  ownerId: string,
  idParam: string,
  body: unknown,
): Promise<DeckData> {
  const deckId = numericId(idParam);
  const row = await getMyDeckRow(ownerId, deckId); // 저장한 덱(복사본)도 내 덱이면 수정 가능 (EnglishCard는 읽기 전용이었음)

  const b = objectBody(body);
  const input: UpdateDeckInput = {};
  if (b.title !== undefined)
    input.title = textField(b.title, "title", true, 100);
  if (b.description !== undefined)
    input.description = textField(b.description, "description", false, 1000);
  if (b.isPublic !== undefined)
    input.isPublic = booleanField(b.isPublic, "isPublic");
  // 저장한 덱은 공개 금지: 남의 덱을 복사해서 내 이름으로 다시 공유하는 걸 막음
  if (row.is_saved && input.isPublic === true)
    throw new HttpError(409, "저장한 덱은 공개할 수 없습니다.");
  if (b.category !== undefined) input.category = category(b.category);
  // 공개 덱은 주제가 꼭 있어야 함 (12/4 결정): 둘러보기 주제 필터에 안 잡히는 공유 덱이 생기지 않게
  //   공개로 바꿀 때 · 공개 중에 주제를 비울 때 둘 다 막음
  if ((input.isPublic ?? row.is_public) && !(input.category ?? row.category))
    throw new HttpError(400, "공개하려면 주제를 골라 주세요.");
  // coverUrl은 여기서 안 받음 → 표지는 /:id/cover 라우트로만
  if (Object.keys(input).length === 0)
    throw new HttpError(400, "수정할 값을 하나 이상 보내세요.");

  const { data, error } = await getSupabase()
    .from("decks")
    .update({ ...deckToUpdate(input), updated_at: new Date().toISOString() }) // updated_at은 service에서 (12/1 결정)
    .eq("id", deckId)
    .eq("owner_id", ownerId) // 위에서 확인했어도 한 번 더 "내 덱만" (확인과 수정 사이에 바뀔 수 있어서)
    .select("*")
    .single();
  if (error) throwDatabaseError(error);
  return deckFromDatabase(data!);
}

// ── 6) 내 덱 삭제 ──
// 두 가지 선택지 (12/1 결정): DELETE /api/decks/:id               → 덱만 삭제 (카드는 저장소에 남음)
//                             DELETE /api/decks/:id?withCards=true → 덱 + 이 덱에만 있던 카드도 삭제
// deck_cards는 on delete cascade라 덱을 지우면 "덱-카드 연결"은 자동으로 지워짐
// 누가 내 덱을 복사해 갔어도 삭제됨: source_deck_id FK가 on delete set null (마이그레이션 copy_source_set_null)
//   → 그 사람의 복사본은 남고, 복사본의 source_deck_id만 null이 됨
export async function deleteDeck(
  ownerId: string,
  idParam: string,
  query?: unknown, // controller에서 req.query를 넘겨야 withCards가 동작
): Promise<void> {
  const deckId = numericId(idParam);
  const row = await getMyDeckRow(ownerId, deckId); // 없거나 남의 덱이면 404
  const db = getSupabase();
  const withCards =
    ((query ?? {}) as Record<string, unknown>).withCards === "true";

  // 같이 지울 카드 고르기: 이 덱의 카드 중 "내 다른 덱에는 없는" 카드만
  // (다른 덱에도 들어 있는 카드를 지우면 그 덱에서도 사라지니까 남김)
  let onlyHere: number[] = [];
  if (withCards) {
    const links = await db
      .from("deck_cards")
      .select("card_id")
      .eq("deck_id", deckId);
    if (links.error) throwDatabaseError(links.error);
    const ids = (links.data ?? []).map((l) => l.card_id);
    if (ids.length) {
      const others = await db
        .from("deck_cards")
        .select("card_id")
        .in("card_id", ids)
        .neq("deck_id", deckId); // 다른 덱에 들어 있는 연결
      if (others.error) throwDatabaseError(others.error);
      const keep = new Set((others.data ?? []).map((o) => o.card_id));
      onlyHere = ids.filter((id) => !keep.has(id));
    }
  }

  // 순서: 덱 삭제 → 카드 삭제 → 표지 파일 삭제 (한 트랜잭션은 아님)
  //   덱을 먼저 지우는 이유: 카드 삭제가 실패해도 카드는 "정리 안 된 카드"로 저장소에 남을 뿐 데이터가 깨지지 않음
  //   표지 파일(Storage)은 DB 밖이라 트랜잭션으로 묶을 수 없음 → 맨 마지막에, 실패하면 로그만
  const { error } = await db
    .from("decks")
    .delete()
    .eq("id", deckId)
    .eq("owner_id", ownerId);
  if (error) throwDatabaseError(error);

  if (onlyHere.length) {
    const delCards = await db
      .from("cards")
      .delete()
      .eq("owner_id", ownerId)
      .in("id", onlyHere);
    if (delCards.error) throwDatabaseError(delCards.error);
  }

  // 표지 파일도 지우기 (없어도 에러 아님). 덱은 이미 지워졌으니 실패해도 응답은 성공으로 두고 로그만
  const oldCover = coverPathFromUrl(row.cover_url);
  if (oldCover) {
    const rm = await db.storage.from(COVER_BUCKET).remove([oldCover]);
    if (rm.error) console.error("[cover remove failed]", rm.error);
  }
}

// ── 7) 내 덱의 카드 (덱 화면 + 덱 안 ▶ 학습) ──
// 평가 저장은 여기 말고 cards.service (POST /api/cards/:id/review)
export async function listDeckCards(
  ownerId: string,
  idParam: string,
): Promise<CardData[]> {
  const deckId = numericId(idParam);
  await getMyDeckRow(ownerId, deckId);
  const { data, error } = await getSupabase()
    .from("deck_cards")
    .select("position, cards(*, card_phrases(text, occurrence))") // 12/7: 덱 학습에도 형광펜 (같은 요청 안 join)
    .eq("deck_id", deckId)
    .order("position", { ascending: true }); // 덱 안 순서대로
  if (error) throwDatabaseError(error);
  return (data ?? []).flatMap((l) =>
    l.cards ? [cardFromDatabase(l.cards)] : [],
  );
}

// ── 8) 내 덱의 카드를 통째로 교체 (EnglishCard setDeckCards와 같은 방식) ──
// 쓰는 곳 (EnglishCard 저장소 화면): 카드를 다른 덱으로 옮기기 · 덱에 넣기/빼기 · 순서 바꾸기 · 되돌리기
//   "이 덱의 최종 카드 목록"을 한 번에 보내면 넣기/빼기/순서를 따로 만들 필요가 없음
// body: { cardIds: [3, 1, 7] } → 이 순서 그대로 position 1, 2, 3 / 빈 배열이면 덱을 비움
export async function setDeckCards(
  ownerId: string,
  idParam: string,
  body: unknown,
): Promise<CardData[]> {
  const deckId = numericId(idParam);
  await getMyDeckRow(ownerId, deckId);
  const { cardIds } = objectBody(body);
  if (
    !Array.isArray(cardIds) ||
    !cardIds.every((v) => Number.isSafeInteger(v) && v > 0)
  )
    throw new HttpError(400, "cardIds는 양의 정수 배열이어야 합니다.");
  const unique = [...new Set(cardIds as number[])]; // 같은 카드 두 번 → (deck_id, card_id) 기본키 충돌 방지

  // 내 카드만 남기기
  // 정상 화면은 내 카드 id만 보냄. 그런데 누가 개발자 도구나 curl로 남의 카드 id(예: 999)를 직접 넣어 보낼 수 있음
  //   → 안 막으면 남의 카드가 내 덱에 들어와서 그 카드 내용을 볼 수 있게 됨
  const db = getSupabase();
  let valid: number[] = [];
  if (unique.length) {
    // 빈 배열로 .in()을 부르지 않게
    const mine = await db
      .from("cards")
      .select("id")
      .eq("owner_id", ownerId)
      .in("id", unique);
    if (mine.error) throwDatabaseError(mine.error);
    const mineSet = new Set((mine.data ?? []).map((c) => c.id));
    valid = unique.filter((id) => mineSet.has(id)); // 보낸 순서 유지
    // 남의 id · 이미 지운 카드 id가 섞여 있으면 조용히 빼고 나머지만 저장 (EnglishCard 방식, 12/2 결정)
    //   이유: 다른 탭에서 카드를 지운 직후처럼 정상 화면에서도 생길 수 있어서, 400으로 전체를 거절하면 불편함
    //   남의 카드는 어차피 저장되지 않으니 안전함
  }

  // 지우기 → 넣기 순서. 넣기가 실패하면 덱이 빈 채로 남지 않게, 지우기 전 연결을 기억해 뒀다가 되돌림
  const before = await db
    .from("deck_cards")
    .select("card_id, position, added_at") // added_at: 다시 넣을 때 원래 넣은 시각 유지 (12/6, 장면 둘러보기 "최근" 기준)
    .eq("deck_id", deckId);
  if (before.error) throwDatabaseError(before.error);

  const del = await db.from("deck_cards").delete().eq("deck_id", deckId);
  if (del.error) throwDatabaseError(del.error);
  if (valid.length) {
    const addedAt = new Map((before.data ?? []).map((l) => [l.card_id, l.added_at])); // 카드 id → 처음 넣은 시각
    const now = new Date().toISOString();
    const rows = valid.map((card_id, i) => ({
      deck_id: deckId,
      card_id,
      position: i + 1,
      added_at: addedAt.get(card_id) ?? now, // 원래 있던 카드는 그 시각, 새로 넣은 카드만 지금
    }));
    const ins = await db.from("deck_cards").insert(rows);
    if (ins.error) {
      if (before.data?.length)
        await db
          .from("deck_cards")
          .insert(before.data.map((l) => ({ deck_id: deckId, ...l }))); // 되돌리기
      throwDatabaseError(ins.error);
    }
  }
  // card_count는 트리거가 자동으로 맞춤 → 여기선 updated_at만 (덱 내용이 바뀌었으니 "최근 수정순"에 반영)
  const upd = await db
    .from("decks")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", deckId)
    .eq("owner_id", ownerId);
  if (upd.error) throwDatabaseError(upd.error);
  return listDeckCards(ownerId, idParam);
}

// ── 9) 공유 덱을 내 덱으로 복사 ("저장" 버튼) ──
// 복사 모델: 덱 · 카드를 내 것으로 새로 만들고 source_deck_id · source_card_id로 원본을 표시
// 복습 상태는 사람마다 따로라 easy_streak 0부터 시작 → 이후 덱 안 ▶ 학습에서 평가가 저장됨
export async function saveDeck(
  ownerId: string,
  idParam: string,
): Promise<DeckData> {
  const db = getSupabase();
  const source = await getPublicDeck(idParam); // 공개 원본이 아니면 여기서 404
  if (source.deck.ownerId === ownerId)
    throw new HttpError(409, "내가 만든 덱은 저장할 수 없습니다.");

  // 같은 덱을 두 번 저장하면 409 → 클라이언트가 "이미 저장한 덱" 안내 (12/2 결정)
  const dup = await db
    .from("decks")
    .select("id")
    .eq("owner_id", ownerId)
    .eq("source_deck_id", source.deck.id)
    .limit(1); // maybeSingle은 2개 이상이면 에러라 limit(1)
  if (dup.error) throwDatabaseError(dup.error);
  if (dup.data.length) throw new HttpError(409, "이미 저장한 덱입니다.");

  // 단계: 덱 만들기 → 표지 복사 → 카드 복사 → 덱-카드 연결 (한 트랜잭션은 아님)
  //   덱을 만든 뒤 단계에서 실패하면 지금까지 만든 것(덱 · 카드 · 표지 파일)을 지우고 에러를 다시 던짐
  //   → 반쯤 복사된 덱이 남지 않음
  const deckIns = await db
    .from("decks")
    .insert({
      owner_id: ownerId,
      source_deck_id: source.deck.id, // 출처 (중복 저장 막기에 씀)
      is_saved: true, // 저장한 덱 표시 (원본이 지워져도 유지)
      title: source.deck.title,
      description: source.deck.description,
      category: source.deck.category,
      cover_url: null, // 표지는 아래에서 파일을 복사한 뒤 채움
      is_public: false, // 복사본은 비공개 (복사본이 다시 공유 목록에 뜨지 않게)
      // card_count는 안 넣음: 아래에서 deck_cards를 넣으면 트리거가 셈
    })
    .select("*")
    .single();
  if (deckIns.error) throwDatabaseError(deckIns.error);
  let newDeck = deckIns.data!;
  const createdCardIds: number[] = []; // 실패하면 지울 카드
  const newCover = newCoverPath(ownerId, newDeck.id);

  try {
    // 표지도 내 경로로 파일 복사 (12/1 결정) → 원본 주인이 표지를 바꾸거나 지워도 내 덱 표지는 그대로
    // 복사가 실패하면 null 그대로 → 클라이언트가 첫 카드 썸네일을 보여 줌 (저장 자체는 계속)
    const sourceCover = coverPathFromUrl(source.deck.coverUrl);
    if (sourceCover) {
      const cp = await db.storage
        .from(COVER_BUCKET)
        .copy(sourceCover, newCover);
      if (!cp.error) {
        const upd = await db
          .from("decks")
          .update({ cover_url: coverPublicUrl(newCover) })
          .eq("id", newDeck.id)
          .eq("owner_id", ownerId)
          .select("*")
          .single();
        if (upd.error) throwDatabaseError(upd.error);
        newDeck = upd.data!;
      }
    }

    if (source.cards.length) {
      const cardIns = await db
        .from("cards")
        .insert(
          source.cards.map((c) => ({
            owner_id: ownerId,
            source_card_id: c.id,
            video_id: c.videoId,
            original: c.original,
            translation: c.translation,
            memo: "", // 원본 사람의 개인 메모는 복사 안 함 (공개 응답에도 없음)
            start_seconds: c.startSeconds,
            end_seconds: c.endSeconds,
          })),
        )
        .select("id");
      if (cardIns.error) throwDatabaseError(cardIns.error);
      createdCardIds.push(...(cardIns.data ?? []).map((c) => c.id));
      // insert 결과는 보낸 순서대로 돌아옴 → 같은 순서로 position
      const links = createdCardIds.map((card_id, i) => ({
        deck_id: newDeck.id,
        card_id,
        position: i + 1,
      }));
      const linkIns = await db.from("deck_cards").insert(links);
      if (linkIns.error) throwDatabaseError(linkIns.error);
    }
  } catch (err) {
    // 정리: 만든 카드 → 만든 덱(연결은 cascade로 같이) → 복사한 표지 파일. 정리 중 실패는 로그만
    if (createdCardIds.length) {
      const c = await db
        .from("cards")
        .delete()
        .eq("owner_id", ownerId)
        .in("id", createdCardIds);
      if (c.error) console.error("[saveDeck cleanup cards]", c.error);
    }
    const d = await db
      .from("decks")
      .delete()
      .eq("id", newDeck.id)
      .eq("owner_id", ownerId);
    if (d.error) console.error("[saveDeck cleanup deck]", d.error);
    await db.storage.from(COVER_BUCKET).remove([newCover]);
    throw err; // 원래 에러는 그대로 errorHandler로
  }
  // newDeck은 deck_cards를 넣기 전에 읽은 줄이라 card_count가 0 → 트리거가 센 값을 다시 읽어서 돌려줌 (12/2 curl 테스트에서 발견)
  const fresh = await db
    .from("decks")
    .select("*")
    .eq("id", newDeck.id)
    .eq("owner_id", ownerId)
    .single();
  if (fresh.error) throwDatabaseError(fresh.error);
  return deckFromDatabase(fresh.data!);
}

// ── 9-1) 공유 덱 카드 한 장만 내 카드로 복사 (POST /api/decks/public/:id/cards/:cardId/copy) ──
// 공유 덱 화면 카드별 ＋ 버튼. body { deckId?: number } → 그 내 덱 맨 끝에 넣음, 없으면 "정리 안 된 카드"
// 덱 전체 저장과 같은 복사 방식: source_card_id로 원본 표시, 메모는 안 가져옴, 복습 상태는 0부터
export async function copyPublicCard(
  ownerId: string,
  deckIdParam: string,
  cardIdParam: string,
  body: unknown,
): Promise<CardData> {
  const source = await getPublicDeck(deckIdParam); // 공개 원본이 아니면 404
  if (source.deck.ownerId === ownerId)
    throw new HttpError(409, "내가 만든 덱의 카드는 복사할 수 없습니다.");
  const cardId = numericId(cardIdParam);
  const card = source.cards.find((c) => c.id === cardId);
  if (!card) throw new HttpError(404, "카드를 찾을 수 없습니다."); // 이 덱에 없는 카드

  const { deckId } = objectBody(body ?? {}); // body 없이 보내도 됨
  const targetId =
    deckId === undefined || deckId === null ? null : positiveInt(deckId, "deckId");
  if (targetId !== null) await getMyDeckRow(ownerId, targetId); // 내 덱이 아니면 404

  const db = getSupabase();
  // 같은 카드를 두 번 복사하면 409 (덱 전체를 저장해서 이미 있는 경우도 포함)
  const dup = await db
    .from("cards")
    .select("id")
    .eq("owner_id", ownerId)
    .eq("source_card_id", card.id)
    .limit(1);
  if (dup.error) throwDatabaseError(dup.error);
  if (dup.data.length) throw new HttpError(409, "이미 내 카드에 있어요.");

  const ins = await db
    .from("cards")
    .insert({
      owner_id: ownerId,
      source_card_id: card.id,
      video_id: card.videoId,
      original: card.original,
      translation: card.translation,
      memo: "",
      start_seconds: card.startSeconds,
      end_seconds: card.endSeconds,
    })
    .select("*")
    .single();
  if (ins.error) throwDatabaseError(ins.error);
  const created = ins.data!;

  if (targetId !== null) {
    try {
      // 덱 맨 끝 = 지금 가장 큰 position + 1
      const last = await db
        .from("deck_cards")
        .select("position")
        .eq("deck_id", targetId)
        .order("position", { ascending: false })
        .limit(1);
      if (last.error) throwDatabaseError(last.error);
      const position = (last.data?.[0]?.position ?? 0) + 1;
      const link = await db
        .from("deck_cards")
        .insert({ deck_id: targetId, card_id: created.id, position });
      if (link.error) throwDatabaseError(link.error);
      const upd = await db
        .from("decks")
        .update({ updated_at: new Date().toISOString() }) // "최근 수정순"에 반영
        .eq("id", targetId)
        .eq("owner_id", ownerId);
      if (upd.error) throwDatabaseError(upd.error);
    } catch (err) {
      // 덱에 못 넣었으면 방금 만든 카드도 지움 → 반쯤 된 복사가 안 남음
      await db.from("cards").delete().eq("id", created.id).eq("owner_id", ownerId);
      throw err;
    }
  }
  return cardFromDatabase(created);
}

// ── 10) 표지 올리기/바꾸기 (PUT /api/decks/:id/cover) ──
// body = 이미지 Buffer (routes의 express.raw가 Content-Type이 이미지일 때만 Buffer로 만듦)
export async function uploadDeckCover(
  ownerId: string,
  idParam: string,
  body: unknown,
): Promise<DeckData> {
  const deckId = numericId(idParam);
  const row = await getMyDeckRow(ownerId, deckId); // 내 덱 아니면 404
  const type = imageFile(body); // 진짜 jpeg/png/webp인지 검사 (utils/input). 아니면 415

  const db = getSupabase();
  const path = newCoverPath(ownerId, deckId); // 올릴 때마다 새 이름
  const up = await db.storage
    .from(COVER_BUCKET)
    .upload(path, body as Buffer, imageUploadOptions(type)); // 12/16: 이전 { contentType: type } (캐시 기본 1시간) → 캐시 1년
  if (up.error) {
    console.error("[cover upload failed]", up.error);
    throw new HttpError(500, "표지 업로드에 실패했습니다.");
  }

  const { data, error } = await db
    .from("decks")
    .update({
      cover_url: coverPublicUrl(path),
      updated_at: new Date().toISOString(),
    })
    .eq("id", deckId)
    .eq("owner_id", ownerId)
    .select("*")
    .single();
  if (error) throwDatabaseError(error);
  // 예전 표지 파일 지우기 (새 이름으로 올렸으니 옛 파일이 남음). 실패해도 새 표지는 이미 저장됐으니 로그만
  const oldCover = coverPathFromUrl(row.cover_url);
  if (oldCover) {
    const rm = await db.storage.from(COVER_BUCKET).remove([oldCover]);
    if (rm.error) console.error("[old cover remove failed]", rm.error);
  }
  return deckFromDatabase(data!);
}

// ── 11) 표지 지우기 (DELETE /api/decks/:id/cover) ──
// 지운 뒤 cover_url = null → 클라이언트가 다시 첫 카드 썸네일을 보여 줌
export async function removeDeckCover(
  ownerId: string,
  idParam: string,
): Promise<DeckData> {
  const deckId = numericId(idParam);
  const row = await getMyDeckRow(ownerId, deckId);
  const db = getSupabase();
  const oldCover = coverPathFromUrl(row.cover_url);
  if (oldCover) {
    const rm = await db.storage.from(COVER_BUCKET).remove([oldCover]);
    if (rm.error) {
      console.error("[cover remove failed]", rm.error);
      throw new HttpError(500, "표지 삭제에 실패했습니다.");
    }
  }

  const { data, error } = await db
    .from("decks")
    .update({ cover_url: null, updated_at: new Date().toISOString() })
    .eq("id", deckId)
    .eq("owner_id", ownerId)
    .select("*")
    .single();
  if (error) throwDatabaseError(error);
  return deckFromDatabase(data!);
}
