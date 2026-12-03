// content/resize.js — 사이드바 창 크기 조절 (sidebar.js에서 분리)
// content 스크립트 5번째. dom.js의 h()를 씀 → sidebar.js의 buildShell이 enableResize(root)를 부름
// 왼쪽 가장자리 = 너비, 아래 가장자리 = 높이. 둘 다 이 브라우저(youtube.com localStorage)에 기억

// 창 크기(resize) 리스너를 떼는 함수. 사이드바를 닫거나 새로 그릴 때 불러서 리스너가 쌓이지 않게
let stopResize = () => {};

const WIDTH_KEY = "sc-sidebar-width";
const MIN_W = 320;
const maxWidth = () => Math.max(MIN_W, Math.min(900, window.innerWidth - 48));
const clampWidth = (w) => Math.min(maxWidth(), Math.max(MIN_W, Math.round(w)));
const HEIGHT_KEY = "sc-sidebar-height";
const MIN_H = 360; // 카드 다듬기 패널이 잘리지 않는 최소 높이
const maxHeight = () => Math.max(MIN_H, window.innerHeight - 96); // 위 72px + 아래 여백 24px
const clampHeight = (v) => Math.min(maxHeight(), Math.max(MIN_H, Math.round(v)));

function enableResize(root) {
  // 저장된 크기 복원
  let saved = NaN;
  let savedH = NaN;
  try {
    saved = parseInt(localStorage.getItem(WIDTH_KEY) || "", 10);
    savedH = parseInt(localStorage.getItem(HEIGHT_KEY) || "", 10);
  } catch {}
  if (saved) root.style.width = `${clampWidth(saved)}px`;
  if (savedH) root.style.height = `${clampHeight(savedH)}px`;

  // ── 너비 손잡이: 왼쪽 가장자리 ──
  const grip = h("div", {
    class: "sc-resize",
    role: "separator",
    "aria-orientation": "vertical",
    "aria-label": "창 너비 조절 (드래그 · 더블클릭하면 기본 너비)",
    title: "드래그해서 너비 조절 · 더블클릭하면 기본 너비",
    tabindex: "0",
  });
  root.prepend(grip);

  const setWidth = (w) => {
    const next = clampWidth(w);
    root.style.width = `${next}px`;
    try {
      localStorage.setItem(WIDTH_KEY, String(next));
    } catch {}
  };

  // 포인터를 붙잡아 두면(setPointerCapture) 마우스가 영상 위로 지나가도 드래그가 안 끊김
  grip.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    root.classList.add("sc-resizing");
  });
  grip.addEventListener("pointermove", (e) => {
    if (!grip.hasPointerCapture(e.pointerId)) return;
    setWidth(root.getBoundingClientRect().right - e.clientX); // 너비 = 오른쪽 끝 - 마우스 x
  });
  const stop = (e) => {
    if (grip.hasPointerCapture(e.pointerId)) grip.releasePointerCapture(e.pointerId);
    root.classList.remove("sc-resizing");
  };
  grip.addEventListener("pointerup", stop);
  grip.addEventListener("pointercancel", stop);

  // 키보드: ← 넓히기 / → 줄이기
  grip.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setWidth(root.getBoundingClientRect().width + (e.key === "ArrowLeft" ? 24 : -24));
  });
  grip.addEventListener("dblclick", () => {
    root.style.width = "";
    try {
      localStorage.removeItem(WIDTH_KEY);
    } catch {}
  });

  // ── 높이 손잡이: 아래 가장자리. 줄이면 아래쪽 추천 영상이 보임 ──
  const gripH = h("div", {
    class: "sc-resize-h",
    role: "separator",
    "aria-orientation": "horizontal",
    "aria-label": "창 높이 조절 (드래그 · 더블클릭하면 기본 높이)",
    title: "드래그해서 높이 조절 · 더블클릭하면 기본 높이",
    tabindex: "0",
  });
  root.append(gripH);

  const setHeight = (v) => {
    const next = clampHeight(v);
    root.style.height = `${next}px`;
    try {
      localStorage.setItem(HEIGHT_KEY, String(next));
    } catch {}
  };
  gripH.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    gripH.setPointerCapture(e.pointerId);
    root.classList.add("sc-resizing");
  });
  gripH.addEventListener("pointermove", (e) => {
    if (!gripH.hasPointerCapture(e.pointerId)) return;
    setHeight(e.clientY - root.getBoundingClientRect().top); // 높이 = 마우스 y - 창 위쪽 끝
  });
  const stopH = (e) => {
    if (gripH.hasPointerCapture(e.pointerId)) gripH.releasePointerCapture(e.pointerId);
    root.classList.remove("sc-resizing");
  };
  gripH.addEventListener("pointerup", stopH);
  gripH.addEventListener("pointercancel", stopH);

  // 키보드: ↑ 줄이기 / ↓ 늘리기
  gripH.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    setHeight(root.getBoundingClientRect().height + (e.key === "ArrowDown" ? 24 : -24));
  });
  gripH.addEventListener("dblclick", () => {
    root.style.height = "";
    try {
      localStorage.removeItem(HEIGHT_KEY);
    } catch {}
  });

  // 브라우저 창을 줄였을 때 사이드바가 화면을 넘지 않게
  // 떼려면 같은 함수를 removeEventListener에 줘야 해서 onResize라는 이름으로 들고 있음
  const onResize = () => {
    if (!root.isConnected) return;
    if (root.style.width) root.style.width = `${clampWidth(root.getBoundingClientRect().width)}px`;
    if (root.style.height) root.style.height = `${clampHeight(root.getBoundingClientRect().height)}px`;
  };
  window.addEventListener("resize", onResize);
  stopResize = () => {
    window.removeEventListener("resize", onResize);
    stopResize = () => {};
  };
}
