// lib/sceneRange.ts — 카드 구간(시작 · 끝 초)을 유튜브 플레이어에 넘길 값으로 바꿈 (12/8)
// 왜 따로 뺌: ScenePlayer · ThumbPlayer가 같이 쓰고, 테스트로 "저장한 구간 = 재생 구간"을 확인하려고

// 1단계(빨강, 12/8): 플레이어에 박혀 있던 계산 그대로 꺼내서 테스트 → 12.1 ~ 15.1 등 4개 실패 확인
// export function toLoadArgs(videoId: string, start: number, end: number) {
//   return {
//     videoId,
//     startSeconds: Math.floor(start),
//     endSeconds: Math.ceil(end),
//   };
// }

// 2단계(초록): 소수 그대로. playerVars의 start · end는 정수만 받아서 → loadVideoById({ startSeconds, endSeconds })로 넘김 (소수 받음)
export function toLoadArgs(videoId: string, start: number, end: number) {
  return { videoId, startSeconds: start, endSeconds: end };
}
