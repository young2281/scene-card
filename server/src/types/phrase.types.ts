// src/types/phrase.types.ts — 단어장 (12/7)
// 형광펜으로 칠한 표현 하나 + 그 표현이 나온 카드(장면) 정보
export interface WordItem {
  id: number;
  text: string; // 칠한 표현 그대로 ("green light")
  occurrence: number; // 문장에 같은 표현이 여러 번이면 몇 번째 (형광펜 위치 찾기용)
  meaning: string; // 문장 속 뜻 ("허락"). 아직 없으면 "" → 단어장이 열릴 때 한꺼번에 채움
  createdAt: string;
  card: {
    id: number;
    videoId: string;
    original: string; // 원래 문장 (표현 부분을 형광펜으로)
    translation: string;
    startSeconds: number;
    endSeconds: number;
  } | null; // 카드를 지우면 표현도 같이 지워져서 보통 null 아님 (join 결과라 타입상 비워 둠)
}
