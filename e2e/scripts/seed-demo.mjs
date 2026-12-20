// e2e/scripts/seed-demo.mjs — 손으로 UI를 둘러보기 위한 데모 데이터 (테스트 DB · 테스트 계정에만) (12/19)
// 실행: npm run seed:demo   (테스트 서버 4001 켜져 있고, npm run login 을 한 번 한 뒤)
// 만드는 것 (다시 실행하면 이전 데모를 지우고 새로 만듦)
//   - 공개 덱 "데모 · 일상 영어" (주제: 일상·여행) + 카드 3장 → 홈 "이번 주 인기 덱" · /browse 에 보임
//   - 비공개 덱 "데모 · 내 덱" + 카드 2장 → 저장소 · 내 덱
//   - 카드 5장은 새 카드라 모두 "오늘 복습" 대상 → /review 가 "1 / 5"로 시작
// 정리: npm run clean:demo
import { API, VIDEO_ID, authHeaders } from "./api.mjs";
import { removeDemo, DEMO_PREFIX } from "./demo-common.mjs";

const headers = authHeaders();
await removeDemo(headers);

async function post(path, body) {
  const res = await fetch(`${API}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  if (res.status !== 201) throw new Error(`${path} 실패 ${res.status}: ${await res.text()}`);
  return (await res.json()).data;
}

// 같은 공개 예제 영상의 서로 다른 구간
const decks = [
  {
    deck: { title: `${DEMO_PREFIX} · 일상 영어`, description: "UI 확인용 공개 덱", isPublic: true, category: "daily" },
    cards: [
      { original: `${DEMO_PREFIX} How have you been?`, translation: "어떻게 지냈어?", startSeconds: 10, endSeconds: 13 },
      { original: `${DEMO_PREFIX} I'll catch up with you later.`, translation: "나중에 따라갈게.", startSeconds: 20, endSeconds: 24 },
      { original: `${DEMO_PREFIX} That makes sense.`, translation: "그거 말 되네.", startSeconds: 30, endSeconds: 33 },
    ],
  },
  {
    deck: { title: `${DEMO_PREFIX} · 내 덱`, description: "UI 확인용 비공개 덱" },
    cards: [
      { original: `${DEMO_PREFIX} Could you say that again?`, translation: "다시 말해 줄래?", startSeconds: 40, endSeconds: 43 },
      { original: `${DEMO_PREFIX} No worries.`, translation: "걱정 마.", startSeconds: 50, endSeconds: 53 },
    ],
  },
];

for (const { deck, cards } of decks) {
  const { deck: made } = await post("/api/decks", deck);
  for (const c of cards) await post("/api/cards", { ...c, videoId: VIDEO_ID, deckId: made.id });
  console.log(`덱 "${made.title}" (id ${made.id}) · 카드 ${cards.length}장`);
}
console.log("둘러보기: http://localhost:5174/ · /library · /review");
