// tests/account-delete.db.test.ts — 회원 탈퇴(즉시 삭제)가 진짜로 다 지우는지 (12/9)
// ⚠️ 진짜 Supabase(운영 DB)를 씀 → npm test에선 건너뜀, `npm run test:db`로만 실행
//   만드는 건 delete-test-…@example.com 테스트 계정 2개뿐이고, 끝나면 afterAll이 정리함
//   필요: server/.env의 SUPABASE_URL · SUPABASE_SECRET_KEY (값은 출력 안 함)
//   먼저 할 것: npx supabase db push (마이그레이션 20261209120000_delete_account)
import "dotenv/config";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { createClient } from "@supabase/supabase-js";
import createApp from "../src/app";
import { getSupabase } from "../src/config/supabase";

const RUN = process.env.RUN_DB_TESTS === "1";
const AVATAR = "Avatar"; // profiles.service와 같은 버킷 이름
const COVER = "Deck Cover"; // decks.service와 같은 버킷 이름
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
); // 1×1 투명 png (Storage 업로드 확인용)

type TestUser = { id: string; token: string };

(RUN ? describe : describe.skip)("DELETE /api/profiles/me — 회원 탈퇴 즉시 삭제", () => {
  jest.setTimeout(30_000);
  // RUN일 때만 만듦 (npm test에서 .env 없다고 멈추지 않게)
  const db = RUN ? getSupabase() : (undefined as never);
  const app = RUN ? createApp() : (undefined as never);

  let A: TestUser | undefined; // 탈퇴할 사람
  let B: TestUser | undefined; // A의 카드를 저장해 간 사람
  let deckId = 0, cardId = 0, copyId = 0;
  let coverPath = "", avatarPath = "";

  // 테스트 계정 만들기 → 로그인 토큰 받기 (프로필은 auth 트리거가 만듦)
  async function makeUser(): Promise<TestUser> {
    const email = `delete-test-${randomUUID()}@example.com`;
    const password = randomUUID(); // 테스트 안에서만 쓰고 출력 안 함
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    // 로그인은 별도 클라이언트로 (공용 서버 클라이언트가 이 사용자 세션으로 바뀌지 않게)
    const login = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const s = await login.auth.signInWithPassword({ email, password });
    if (s.error) throw s.error;
    return { id: data.user.id, token: s.data.session!.access_token };
  }

  // owner_id로 남은 줄 세기
  async function countByOwner(table: "decks" | "cards" | "review_logs" | "card_phrases", ownerId: string) {
    const { count, error } = await db.from(table).select("*", { count: "exact", head: true }).eq("owner_id", ownerId);
    if (error) throw error;
    return count ?? 0;
  }

  beforeAll(async () => {
    A = await makeUser();
    B = await makeUser();

    // A의 데이터 (실제 앱이 만드는 것과 같은 종류)
    const deck = await db.from("decks").insert({ owner_id: A.id, title: "탈퇴 테스트 덱", is_public: true }).select("id").single();
    if (deck.error) throw deck.error;
    deckId = deck.data.id;
    const card = await db
      .from("cards")
      .insert({ owner_id: A.id, original: "Look Celia, we have to follow our passions;", video_id: "R6MlUcmOul8", start_seconds: 25, end_seconds: 27.3, memo: "A의 개인 메모" })
      .select("id")
      .single();
    if (card.error) throw card.error;
    cardId = card.data.id;
    for (const r of [
      await db.from("deck_cards").insert({ deck_id: deckId, card_id: cardId }),
      await db.from("review_logs").insert({ owner_id: A.id, card_id: cardId, rating: 3 }),
      await db.from("card_phrases").insert({ owner_id: A.id, card_id: cardId, text: "passions" }),
    ]) if (r.error) throw r.error;

    // Storage: 표지(주인id/덱id-랜덤) · 프로필 사진(주인id-랜덤) — 실제 서비스와 같은 이름 규칙
    coverPath = `${A.id}/${deckId}-${randomUUID()}`;
    avatarPath = `${A.id}-${randomUUID()}`;
    const up1 = await db.storage.from(COVER).upload(coverPath, PNG_1PX, { contentType: "image/png" });
    if (up1.error) throw up1.error;
    const up2 = await db.storage.from(AVATAR).upload(avatarPath, PNG_1PX, { contentType: "image/png" });
    if (up2.error) throw up2.error;
    const avatarUrl = db.storage.from(AVATAR).getPublicUrl(avatarPath).data.publicUrl;
    const p = await db.from("profiles").update({ avatar: avatarUrl }).eq("id", A.id);
    if (p.error) throw p.error;

    // B가 A의 카드를 저장해 간 복사본 (실제 복사처럼 메모는 비움)
    const copy = await db
      .from("cards")
      .insert({ owner_id: B.id, original: "Look Celia, we have to follow our passions;", video_id: "R6MlUcmOul8", start_seconds: 25, end_seconds: 27.3, memo: "", source_card_id: cardId })
      .select("id")
      .single();
    if (copy.error) throw copy.error;
    copyId = copy.data.id;
  });

  afterAll(async () => {
    // 실패해서 남았을 수도 있는 것까지 정리 (이미 지워졌으면 에러 무시)
    for (const u of [A, B]) if (u) await db.auth.admin.deleteUser(u.id).catch(() => undefined);
    if (coverPath) await db.storage.from(COVER).remove([coverPath]).catch(() => undefined);
    if (avatarPath) await db.storage.from(AVATAR).remove([avatarPath]).catch(() => undefined);
  });

  it("탈퇴 요청이 성공함 (200)", async () => {
    const res = await request(app).delete("/api/profiles/me").set("Authorization", `Bearer ${A!.token}`);
    expect(res.status).toBe(200);
  });

  it("auth 계정과 프로필이 지워짐", async () => {
    const { data } = await db.auth.admin.getUserById(A!.id);
    expect(data.user).toBeNull();
    const p = await db.from("profiles").select("id").eq("id", A!.id);
    expect(p.data).toEqual([]);
  });

  it("덱 · 카드 · 복습 기록 · 형광펜이 0개", async () => {
    expect(await countByOwner("decks", A!.id)).toBe(0);
    expect(await countByOwner("cards", A!.id)).toBe(0);
    expect(await countByOwner("review_logs", A!.id)).toBe(0);
    expect(await countByOwner("card_phrases", A!.id)).toBe(0);
    const link = await db.from("deck_cards").select("deck_id").eq("deck_id", deckId);
    expect(link.data).toEqual([]);
  });

  it("표지 · 프로필 사진 파일이 Storage에서 지워짐", async () => {
    const covers = await db.storage.from(COVER).list(A!.id);
    expect(covers.data ?? []).toHaveLength(0);
    const avatars = await db.storage.from(AVATAR).list("", { search: A!.id });
    expect(avatars.data ?? []).toHaveLength(0);
  });

  it("B가 저장해 간 복사본은 남고 원본 연결만 끊김", async () => {
    const copy = await db.from("cards").select("owner_id, source_card_id").eq("id", copyId).single();
    expect(copy.data).toMatchObject({ owner_id: B!.id, source_card_id: null });
  });

  it("지워진 계정의 옛 토큰으로는 더 못 들어옴 (401)", async () => {
    const res = await request(app).get("/api/profiles/me").set("Authorization", `Bearer ${A!.token}`);
    expect(res.status).toBe(401);
  });
});
