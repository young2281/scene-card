// pages/components/ExtensionGuide/sidebarGuide.ts — "사이드바 쓰는 법" 그림 위 빨간 틀 · 설명 (12/10)
// boxes: [왼쪽, 위, 너비, 높이] = 그림 크기 대비 % → 화면 폭이 바뀌어도 틀이 그림을 따라감
// labelTop: 넓은 화면에서 설명 줄 높이(px, 그림 폭 380px 기준 · 틀 높이에 맞춤). 좁은 화면에선 안 씀(그림 아래 목록)
// 그림: public/guide/07~10 (12/10 캡처에서 잘라 냄) · 좌표도 그 캡처에서 계산
export type GuideImg = "deck" | "editor";
export type SidebarItem = {
  n: number;
  img: GuideImg;
  name: string;
  desc: string;
  boxes: [number, number, number, number][];
  labelTop: number;
  extra?: "menu" | "end"; // 설명 아래 작은 그림 (덱 목록 펼친 모습 · '끝점 ⇄' 상태)
  badgeBelow?: boolean; // 번호가 붙은 버튼 줄이라 번호를 틀 아래로 (겹침 방지)
};

export const SIDEBAR_IMGS: Record<GuideImg, { src: string; alt: string }> = {
  deck: { src: "/guide/07-sidebar-deck.webp", alt: "사이드바 맨 위: 스크립트 · 저장할 덱 고르기" },
  editor: { src: "/guide/08-sidebar-editor.webp", alt: "사이드바 아래: 문장 목록과 카드 다듬기 (형광펜 · AI · 시작점 · 끝점 · 구간 듣기 · 저장)" },
};
export const SIDEBAR_EXTRA = {
  menu: { src: "/guide/09-deck-menu.webp", alt: "저장할 덱 목록: 정리 안 된 카드 · 새 덱 만들기", w: 230 },
  end: { src: "/guide/10-target-end.webp", alt: "‘끝점 ⇄’으로 바뀐 시간 조절 줄", w: 150 },
} as const;
export const SIDEBAR_STAGE_HEIGHT = 796; // 넓은 화면에서 그림 + 설명이 차지하는 높이(px)

export const SIDEBAR_ITEMS: SidebarItem[] = [
  { n: 1, img: "deck", name: "저장할 덱", desc: "카드가 들어갈 덱 · ‘＋ 새 덱 만들기’로 바로 만들 수도 있어요", boxes: [[14.9, 34.9, 82.6, 38.2]], labelTop: 48, extra: "menu" },
  { n: 2, img: "editor", name: "＋", desc: "문장을 카드로 다듬기 시작", boxes: [[85.9, 0.2, 10.9, 8.7]], labelTop: 135 },
  { n: 3, img: "editor", name: "윗 · 아래 문장", desc: "앞뒤 문장 붙이기(＋) · 빼기(−)", boxes: [[38.1, 20.5, 52.2, 6.4]], labelTop: 225 },
  { n: 4, img: "editor", name: "형광펜", desc: "켜고 표현을 드래그 → 단어장에 모여요", boxes: [[75.6, 33.6, 17.5, 6.5]], labelTop: 288 },
  { n: 5, img: "editor", name: "AI", desc: "번역이 어색하면 AI로 다시 해석해요", boxes: [[80.1, 48.1, 13.2, 6.6]], labelTop: 357 },
  { n: 6, img: "editor", name: "시간 숫자", desc: "눌러서 직접 고칠 수 있어요 (예: 0:25.5)", boxes: [[13.1, 57.2, 12.4, 6.6], [58.7, 57.2, 13.8, 6.6]], labelTop: 400 },
  { n: 7, img: "editor", name: "지금", desc: "영상을 멈춘 시점으로 시작점 · 끝점 정하기", boxes: [[4.3, 64.9, 14.7, 6.4], [51.8, 64.9, 15.4, 6.4]], labelTop: 440 },
  { n: 8, img: "editor", name: "메모", desc: "나만 보는 메모 (공개해도 안 보여요)", boxes: [[1.8, 73.4, 95.4, 6.8]], labelTop: 480 },
  { n: 9, img: "editor", name: "구간 듣기", desc: "고른 구간만 들어 보기", boxes: [[1.8, 81.6, 26.5, 8.2]], labelTop: 520 },
  { n: 10, img: "editor", name: "시작점 ⇄", desc: "−·＋로 움직일 쪽 바꾸기 · 누르면 ‘끝점 ⇄’", boxes: [[37.6, 81.9, 17.9, 7.8]], labelTop: 560, extra: "end", badgeBelow: true },
  { n: 11, img: "editor", name: "0.5초 ∨", desc: "한 번에 움직일 간격 고르기", boxes: [[54.9, 81.9, 13.2, 7.8]], labelTop: 644, badgeBelow: true },
  { n: 12, img: "editor", name: "− ＋", desc: "간격만큼 당기기 · 늘리기 (바로 다시 들려줘요)", boxes: [[30.0, 81.9, 8.2, 7.8], [67.2, 81.9, 8.7, 7.8]], labelTop: 684, badgeBelow: true },
  { n: 13, img: "editor", name: "저장", desc: "카드 저장 → 웹 ‘내 저장소’에 모여요", boxes: [[78.5, 90.1, 19.7, 8.2]], labelTop: 724 },
];
