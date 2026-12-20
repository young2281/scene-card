// e2e/scripts/seed-due-card.mjs — 오늘 복습할 카드 N장만 있는 상태로 만들기 (12/19)
// 실행: npm run seed        → 1장 ("1 / 1"로 시작)
//       npm run seed -- 2   → 2장 ("1 / 2"로 시작 · 손으로 UI 확인할 때)
//   (테스트 서버 4001 켜져 있고, npm run login 을 한 번 한 뒤)
import { API, E2E_TEXT, VIDEO_ID, authHeaders, removeE2ECards } from "./api.mjs";

const headers = authHeaders();
const removed = await removeE2ECards(headers); // 남은 E2E 카드부터 정리 → 항상 1장으로 시작
const count = Math.max(1, Number(process.argv[2]) || 1); // 몇 장 만들지 (기본 1)
const ids = [];
for (let i = 0; i < count; i++) {
  const res = await fetch(`${API}/api/cards`, {
    method: "POST",
    headers,
    // 모두 같은 영상 · 같은 구간(10~13초)
    body: JSON.stringify({ videoId: VIDEO_ID, original: E2E_TEXT, translation: "E2E 테스트 문장", startSeconds: 10, endSeconds: 13 }),
  });
  if (res.status !== 201) throw new Error(`카드 생성 실패 ${res.status}: ${await res.text()}`);
  ids.push((await res.json()).data.card.id);
}
console.log(`정리 ${removed}장 → 오늘 복습 카드 ${count}장 준비 (id ${ids.join(", ")}) · http://localhost:5174/review`);
