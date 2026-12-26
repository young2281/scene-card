// e2e/tests/fixtures.ts — 테스트용 데이터 준비 · 정리 (12/19)
// 테스트가 { dueCard }를 받기만 하면: 시작 전에 "오늘 복습할 카드" 1장을 만들고, 끝나면 지움
// 화면 클릭 대신 서버 API로 만드는 이유: 카드 저장은 원래 익스텐션 기능이라 웹 화면엔 저장 흐름이 없고,
//   준비 단계는 확인 대상이 아니라 무대 세팅이라 빠르고 확실한 API가 맞음
// fixture 종류
//   dueCard    : 카드 1장 (10~13초)
//   dueCards   : 카드 2장 (같은 영상 · 10~13초, 20~23초) → 다음 카드로 넘어가는 시나리오용
//   brokenCard : 재생할 수 없는 videoId 카드 1장 → 에러 화면 시나리오용
import { test as base, expect, type APIRequestContext } from "@playwright/test";
import fs from "node:fs";

const API = "http://localhost:4001"; // 테스트 서버
const E2E_TEXT = "E2E test sentence"; // 테스트가 만든 카드 표시 (남은 카드 정리할 때 이 문장으로 찾음)
const VIDEO_ID = "M7lc1UVf-VE"; // 공개 유튜브 영상 (YouTube IFrame API 공식 예제 영상)
// 서버 검사(영문·숫자·_·- 6~20자)는 통과하지만 유튜브 ID 길이(11자)가 아니라 유튜브가 "잘못된 ID" 에러를 냄
const BROKEN_VIDEO_ID = "e2e_bad";

type Card = { id: number; original: string; startSeconds?: number; endSeconds?: number };
type Headers = Record<string, string>;

// auth.setup이 저장한 파일에서 로그인 토큰을 꺼냄 → 서버 API에 "로그인한 사용자"로 요청할 때 씀
function authHeaders(): Headers {
  const state = JSON.parse(fs.readFileSync(".auth/user.json", "utf8"));
  const item = state.origins[0].localStorage.find((i: { name: string }) => i.name.endsWith("-auth-token"));
  return { Authorization: `Bearer ${JSON.parse(item.value).access_token}` };
}

// 지난 실행이 중간에 멈춰서 못 지운 E2E 카드 정리 (테스트 계정에서 이 문장의 카드만)
async function removeLeftovers(request: APIRequestContext, headers: Headers) {
  const res = await request.get(`${API}/api/cards`, { headers });
  const cards: Card[] = (await res.json()).data.cards;
  for (const c of cards.filter((c) => c.original === E2E_TEXT)) {
    await request.delete(`${API}/api/cards/${c.id}`, { headers });
  }
}

// 카드 1장 만들기 → next_review_at이 null이라 서버가 "바로 복습 대상"으로 봄
async function createCard(
  request: APIRequestContext,
  headers: Headers,
  videoId: string,
  startSeconds: number,
  endSeconds: number,
): Promise<Card> {
  const res = await request.post(`${API}/api/cards`, {
    headers,
    data: { videoId, original: E2E_TEXT, translation: "E2E 테스트 문장", startSeconds, endSeconds },
  });
  expect(res.status()).toBe(201);
  const card: Card = (await res.json()).data.card; // 응답: { success, data: { card } }
  return { ...card, startSeconds, endSeconds }; // 테스트가 구간을 바로 쓸 수 있게 같이 돌려줌
}

export const test = base.extend<{ dueCard: Card; dueCards: Card[]; brokenCard: Card }>({
  dueCard: async ({ request }, use) => {
    const headers = authHeaders();
    await removeLeftovers(request, headers);
    const card = await createCard(request, headers, VIDEO_ID, 10, 13);

    await use(card); // ← 여기서 테스트 본문 실행

    // 정리: 성공하든 실패하든 실행됨 → 다음 실행도 같은 조건에서 시작
    await request.delete(`${API}/api/cards/${card.id}`, { headers });
  },

  dueCards: async ({ request }, use) => {
    const headers = authHeaders();
    await removeLeftovers(request, headers);
    const cards = [
      await createCard(request, headers, VIDEO_ID, 10, 13),
      await createCard(request, headers, VIDEO_ID, 20, 23),
    ];

    await use(cards);

    for (const c of cards) await request.delete(`${API}/api/cards/${c.id}`, { headers });
  },

  brokenCard: async ({ request }, use) => {
    const headers = authHeaders();
    await removeLeftovers(request, headers);
    const card = await createCard(request, headers, BROKEN_VIDEO_ID, 10, 13);

    await use(card);

    await request.delete(`${API}/api/cards/${card.id}`, { headers });
  },
});
export { expect };
