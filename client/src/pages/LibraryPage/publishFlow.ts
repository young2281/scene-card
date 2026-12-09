// pages/LibraryPage/publishFlow.ts — 공개 버튼을 눌렀을 때 할 일 (12/9)
// 공개할 때는 주제가 있든 없든 항상 확인 모달 (무엇이 보이는지 안내 + 주제 확인 · 수정), 숨길 때는 바로
export type PublicAction = "confirm" | "unpublish";
export const publicToggleAction = (deck: { isPublic: boolean }): PublicAction =>
  deck.isPublic ? "unpublish" : "confirm";
