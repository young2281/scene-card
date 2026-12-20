// e2e/scripts/demo-common.mjs — 데모 데이터 찾기 · 지우기 (seed-demo · clean-demo 공용) (12/19)
import { API } from "./api.mjs";

export const DEMO_PREFIX = "데모"; // 데모 덱 제목 · 카드 문장 앞에 붙는 표시

export async function removeDemo(headers) {
  // 카드 먼저 (덱을 지워도 카드는 저장소에 남을 수 있어서)
  const cards = (await (await fetch(`${API}/api/cards`, { headers })).json()).data.cards.filter((c) =>
    c.original.startsWith(DEMO_PREFIX),
  );
  for (const c of cards) await fetch(`${API}/api/cards/${c.id}`, { method: "DELETE", headers });
  const decksRes = await (await fetch(`${API}/api/decks`, { headers })).json();
  const decks = (decksRes.data.decks ?? decksRes.data).map((d) => d.deck ?? d).filter((d) => d.title?.startsWith(DEMO_PREFIX));
  for (const d of decks) await fetch(`${API}/api/decks/${d.id}`, { method: "DELETE", headers });
  if (cards.length || decks.length) console.log(`이전 데모 정리: 덱 ${decks.length}개 · 카드 ${cards.length}장`);
}
