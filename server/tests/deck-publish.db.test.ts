// tests/deck-publish.db.test.ts — 주제 없이는 덱을 공개할 수 없는지 (서버 규칙) (12/9)
// 화면은 [공개하기]를 막지만(client publishFlow.test.tsx), API를 직접 불러도 막히는지 확인
// ⚠️ 운영 DB 사용 → npm test에선 건너뜀, npm run test:db로만 실행
//   publish-test-…@example.com 테스트 계정 1개를 만들고 afterAll에서 지움 (덱은 cascade로 같이)
import "dotenv/config";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { createClient } from "@supabase/supabase-js";
import createApp from "../src/app";
import { getSupabase } from "../src/config/supabase";

const RUN = process.env.RUN_DB_TESTS === "1";

(RUN ? describe : describe.skip)("덱 공개에는 주제가 꼭 필요함", () => {
  jest.setTimeout(30_000);
  const db = RUN ? getSupabase() : (undefined as never);
  const app = RUN ? createApp() : (undefined as never);
  let userId = "";
  let token = "";
  const auth = () => ({ Authorization: `Bearer ${token}` });

  // 새 비공개 덱 하나 만들기 (주제는 선택) → 덱 id
  async function newDeck(category?: string): Promise<number> {
    const res = await request(app).post("/api/decks").set(auth()).send({ title: "공개 테스트", ...(category ? { category } : {}) });
    expect(res.status).toBe(201);
    return res.body.data.deck.id;
  }

  beforeAll(async () => {
    const email = `publish-test-${randomUUID()}@example.com`;
    const password = randomUUID(); // 출력 안 함
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    userId = data.user.id;
    const login = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const s = await login.auth.signInWithPassword({ email, password });
    if (s.error) throw s.error;
    token = s.data.session!.access_token;
  });

  afterAll(async () => {
    if (userId) await db.auth.admin.deleteUser(userId).catch(() => undefined);
  });

  it("주제 없는 덱을 공개로 바꾸면 400", async () => {
    const id = await newDeck();
    const res = await request(app).patch(`/api/decks/${id}`).set(auth()).send({ isPublic: true });
    expect(res.status).toBe(400);
  });

  it("주제가 있는 덱은 공개됨", async () => {
    const id = await newDeck("movie");
    const res = await request(app).patch(`/api/decks/${id}`).set(auth()).send({ isPublic: true });
    expect(res.status).toBe(200);
  });

  it("공개 + 주제를 한 번에 보내면 공개됨 (모달의 [공개하기]가 보내는 요청)", async () => {
    const id = await newDeck();
    const res = await request(app).patch(`/api/decks/${id}`).set(auth()).send({ isPublic: true, category: "news" });
    expect(res.status).toBe(200);
  });

  it("공개 중인 덱의 주제를 비우면 400", async () => {
    const id = await newDeck("movie");
    await request(app).patch(`/api/decks/${id}`).set(auth()).send({ isPublic: true });
    const res = await request(app).patch(`/api/decks/${id}`).set(auth()).send({ category: "" });
    expect(res.status).toBe(400);
  });

  it("만들 때부터 공개 + 주제 없음 → 400 (12/9 createDeck에 규칙 추가)", async () => {
    const res = await request(app).post("/api/decks").set(auth()).send({ title: "바로 공개", isPublic: true });
    expect(res.status).toBe(400);
  });
});
