// 사이드바 아이콘 모음 (SVG 문자열, innerHTML로 넣음)
// manifest에서 sidebar.js보다 앞에 있어야 ICON을 쓸 수 있음

const svg = (path, size = 16, extra = "") =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${path}</svg>`;
const ICON = Object.freeze({
  PLUS: svg('<path d="M12 5v14M5 12h14"/>', 18), // 카드로 만들기
  CHECK: svg('<path d="M5 12l5 5 9-10"/>', 18, 'stroke-width="2.6"'), // 저장됨
  CHEV: svg('<path d="M6 9l6 6 6-6"/>', 14), // 해석 펼치기
  PLAY: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  STOP: '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
  CLOCK: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 13), // 지금 시간으로
  DOWN: svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 14, 'stroke-width="2.6"'), // 현재 장면으로
});
