// features/explore/feedSession.ts — 피드 순서 정보 (seed · at), 12/6
// 모듈 변수라 앱이 켜져 있는 동안 유지 (다른 화면에 갔다 와도 같은 순서),
// 새로고침하면 새로 만들어져서 새 순서가 됨 (유튜브 홈처럼)
const make = () => ({
  seed: Math.random().toString(36).slice(2, 10).padEnd(8, "0"), // 영문 · 숫자 8자 (서버 검사: 4~32자)
  at: new Date().toISOString(), // 이 시각 뒤에 공개된 카드는 이번 스크롤에서 제외 → 순서가 안 흔들림
});
let current = make();
export const feedSession = () => current;
export const resetFeedSession = () => (current = make()); // 🤔 "새로 섞기" 버튼용 (아직 안 씀 — 필요하면 화면에 버튼만 붙이면 됨)
