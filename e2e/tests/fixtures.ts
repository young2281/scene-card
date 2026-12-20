// e2e/tests/fixtures.ts — 테스트용 데이터 준비 · 정리 (12/19)
// 테스트가 { dueCard }를 받기만 하면: 시작 전에 "오늘 복습할 카드" 1장을 만들고, 끝나면 지움
// 화면 클릭 대신 서버 API로 만드는 이유: 카드 저장은 원래 익스텐션 기능이라 웹 화면엔 저장 흐름이 없고,
//   준비 단계는 확인 대상이 아니라 무대 세팅이라 빠르고 확실한 API가 맞음
import { test as base, expect, type APIRequestContext } from "@playwright/test";
import fs from "node:fs";

const API = "http://localhost:4001"; // 테스트 서버
const E2E_TEXT = "E2E test sentence"; // 테스트가 만든 카드 표시 (남은 카드 정리할 때 이 문장으로 찾음)
const VIDEO_ID = "M7lc1UVf-VE"; // 공개 유튜브 영상 (YouTube IFrame API 공식 예제 영상)

type Card = { id: number; original: string };

// auth.setup이 저장한 파일에서 로그인 토큰을 꺼냄 → 서버 API에 "로그인한 사용자"로 요청할 때 씀
function authHeaders() {
  const state = JSON.parse(fs.readFileSync(".auth/user.json", "utf8"));
  const item = state.origins[0].localStorage.find((i: { name: string }) => i.name.endsWith("-auth-token"));
  return { Authorization: `Bearer ${JSON.parse(item.value).access_token}` };
}

// 지난 실행이 중간에 멈춰서 못 지운 E2E 카드 정리 (테스트 계정에서 이 문장의 카드만)
async function removeLeftovers(request: APIRequestContext, headers: Record<string, string>) {
  const res = await request.get(`${API}/api/cards`, { headers });
  const cards: Card[] = (await res.json()).data.cards;
  for (const c of cards.filter((c) => c.original === E2E_TEXT)) {
    await request.delete(`${API}/api/cards/${c.id}`, { headers });
  }
}

export const test = base.extend<{ dueCard: Card }>({
  dueCard: async ({ request }, use) => {
    const headers = authHeaders();
    await removeLeftovers(request, headers);

    // 준비: 새 카드 생성 → next_review_at이 null이라 서버가 "바로 복습 대상"으로 봄
    const res = await request.post(`${API}/api/cards`, {
      headers,
      data: { videoId: VIDEO_ID, original: E2E_TEXT, translation: "E2E 테스트 문장", startSeconds: 10, endSeconds: 13 },
    });
    expect(res.status()).toBe(201);
    const card: Card = (await res.json()).data.card; // 응답: { success, data: { card } }

    await use(card); // ← 여기서 테스트 본문 실행

    // 정리: 성공하든 실패하든 실행됨 → 다음 실행도 같은 조건에서 시작
    await request.delete(`${API}/api/cards/${card.id}`, { headers });
  },
});
export { expect };
