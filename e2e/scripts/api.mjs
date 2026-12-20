// e2e/scripts/api.mjs — 테스트 서버(4001) API를 테스트 계정으로 부르는 공용 함수 (12/19)
// tests/fixtures.ts와 같은 방식: auth.setup이 저장한 .auth/user.json에서 로그인 토큰을 꺼내 씀
// 쓰는 곳: Codegen · AI 도구(CLI · Test Agents) 실습 전에 "오늘 복습할 카드"를 손으로 준비할 때
//   (자동 테스트는 fixtures.ts의 dueCard가 알아서 만들고 지움 → 이 스크립트는 사람이 직접 브라우저를 조작하는 실습용)
import fs from "node:fs";

export const API = "http://localhost:4001";
export const E2E_TEXT = "E2E test sentence"; // fixtures.ts와 같은 표시 문장 → 정리할 때 이 문장으로 찾음
export const VIDEO_ID = "M7lc1UVf-VE"; // 공개 유튜브 영상 (YouTube IFrame API 공식 예제 영상)

export function authHeaders() {
  if (!fs.existsSync(".auth/user.json")) {
    throw new Error("로그인 상태 파일이 없어요 → 먼저 npm run login (테스트 서버 · 화면이 켜져 있어야 함)");
  }
  const state = JSON.parse(fs.readFileSync(".auth/user.json", "utf8"));
  const item = state.origins[0].localStorage.find((i) => i.name.endsWith("-auth-token"));
  return { Authorization: `Bearer ${JSON.parse(item.value).access_token}`, "Content-Type": "application/json" };
}

// 테스트 계정의 E2E 카드 전부 삭제 → 오늘 복습 큐를 비운 상태로
export async function removeE2ECards(headers) {
  const res = await fetch(`${API}/api/cards`, { headers });
  if (!res.ok) throw new Error(`카드 목록 실패 ${res.status} (테스트 서버 4001이 켜져 있나요?)`);
  const cards = (await res.json()).data.cards.filter((c) => c.original === E2E_TEXT);
  for (const c of cards) await fetch(`${API}/api/cards/${c.id}`, { method: "DELETE", headers });
  return cards.length;
}
