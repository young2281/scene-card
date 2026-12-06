// src/types/explore.types.ts — 장면 둘러보기 (12/6)
// GET /api/explore/scenes 한 칸. 영어 문장만 (번역 · 메모는 안 보냄, D4)
export interface SceneItem {
  cardId: number;
  deckId: number; // 이 카드가 든 공개 덱 → 담기(copy) · 칸을 눌렀을 때 갈 곳
  videoId: string;
  original: string;
  startSeconds: number;
  endSeconds: number;
  deckTitle: string;
  owner: { name: string; avatar: string } | null; // 만든 사람 (프로필이 없으면 null)
}

export interface ScenePage {
  scenes: SceneItem[];
  nextOffset: number | null; // 다음 요청 offset, null = 끝
}
