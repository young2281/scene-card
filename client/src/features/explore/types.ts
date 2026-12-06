// features/explore/types.ts — 장면 둘러보기 (12/6). 서버 types/explore.types.ts와 같은 모양
export interface SceneItem {
  cardId: number;
  deckId: number; // 이 카드가 든 공개 덱 → 담기(copy) · 칸을 눌렀을 때 갈 곳
  videoId: string;
  original: string; // 영어 문장만 (D4)
  startSeconds: number;
  endSeconds: number;
  deckTitle: string;
  owner: { name: string; avatar: string } | null;
}

export interface ScenePage {
  scenes: SceneItem[];
  nextOffset: number | null; // null = 끝
}

export type SceneQuery = { seed: string; at: string; category: string; offset: number };
