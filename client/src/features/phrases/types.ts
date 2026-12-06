// features/phrases/types.ts — 단어장 (server/src/types/phrase.types.ts WordItem과 같은 모양, 12/7)
export interface WordItem {
  id: number;
  text: string; // 칠한 표현 ("green light")
  occurrence: number; // 문장에 같은 표현이 여러 번이면 몇 번째
  meaning: string; // 문장 속 뜻. "" = 아직 없음 → 단어장이 열릴 때 한꺼번에 채움
  createdAt: string;
  card: { id: number; videoId: string; original: string; translation: string; startSeconds: number; endSeconds: number } | null;
}
