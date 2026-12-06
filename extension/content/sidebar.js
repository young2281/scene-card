// content/sidebar.js — 사이드바 합치기 (React의 App 역할)
// 위(sidebar/top.js) · 가운데(sidebar/list.js) · 아래(sidebar/editor.js)를 만들어 붙이고, 같이 쓰는 값은 state 하나로 모음
// 흐름: state 바꾸기 → syncUi() → list.update() · editor.update() (React의 setState 대신 직접 부름)

// 이전 사이드바의 영상 리스너 떼기 (renderSidebar가 채움)
let teardown = () => {};

// 이전 창 지우고 빈 창 붙이기
function buildShell() {
  teardown();
  stopResize();
  document.getElementById("sc-sidebar")?.remove();
  const root = h("div", { id: "sc-sidebar" });
  document.body.append(root);
  enableResize(root);
  return root;
}

// 안내 문구만 있는 창
function renderMessage(titleText, message) {
  const root = buildShell();
  const close = h("button", { class: "sc-close", type: "button", "aria-label": "닫기", onclick: () => { stopResize(); root.remove(); } }, "×");
  root.append(
    h("div", { class: "sc-top" }, h("div", { class: "sc-title-row" }, h("h2", {}, titleText), close)),
    h("div", { class: "sc-empty" }, message)
  );
}

// ── 사이드바 본체 ── raw = [{ time, text }]
function renderSidebar(raw) {
  const root = buildShell();
  const video = document.querySelector("video");
  const videoId = getVideoId();

  // 줄마다 시작 · 끝 초 (끝 = 다음 줄 시작, 마지막 줄은 +3초)
  const lineSegs = raw.map((r) => ({ ...r, start: parseTimeToSeconds(r.time) ?? 0 }));
  lineSegs.forEach((s, i) => (s.end = i + 1 < lineSegs.length ? lineSegs[i + 1].start : s.start + 3));
  // 12/7: 긴 줄만 그 줄 안에서 짧게 쪼갬 (content/resegment.js, 끄려면 USE_RESEGMENT = false)
  const segs = resegment(lineSegs);

  // ── 같이 쓰는 상태: 바꾼 뒤 syncUi()로 화면에 반영
  const state = {
    savedCards: new Map(), // 줄 번호 → 저장된 카드들
    editing: null, // 다듬는 중인 초안 { origin, ids, en, ko, koAuto, memo, s, e }
    saving: false, // 두 번 누르기 방지
    follow: true, // 재생 위치 따라 자동 스크롤
    active: -1, // 지금 재생 중인 줄
    previewEnd: null, // "이 구간만 듣기" 끝 시각
    pauseAt: null, // ＋로 다듬기를 열면 그 문장 끝 시각 → 거기서 한 번 멈춤 (12/7). 구간 듣기(previewEnd)와 따로
    open: new Set(), // 해석이 펼쳐진 줄
  };

  // ── 각 부분에 내려주는 값 (React의 props). 서로 부르는 함수는 부분을 다 만든 뒤에야 호출됨
  const ctx = {
    state,
    segs,
    video,
    videoId,
    translator: createTranslator(),
    syncUi: () => syncUi(),
    close: () => { teardown(); stopResize(); root.remove(); },
    // top → editor
    say: (text) => top.say(text),
    selectedDeckId: () => top.selectedDeckId(),
    deckName: (id) => top.deckName(id),
    // list ↔ editor
    startDraft: (i) => editor.startDraft(i),
    scrollToActive: () => list.scrollToActive(),
  };

  const top = buildTop(ctx);
  const list = buildList(ctx);
  const editor = buildEditor(ctx);
  root.append(top.el, list.el, editor.el, list.followBtn);

  function syncUi() {
    list.update();
    editor.update();
  }

  // ── 재생 위치 ↔ 목록: 구간 끝이면 멈춤, 지금 줄 표시, (따라가기 중이면) 스크롤
  const onTime = () => {
    const t = video.currentTime;
    if (state.previewEnd !== null && t >= state.previewEnd) {
      video.pause();
      state.previewEnd = null;
      syncUi();
    }
    // 12/7: ＋한 문장이 끝나면 멈춤. 사용자가 앞으로 많이 건너뛰었으면(끝 + 1.5초 넘음) 멈추지 않고 취소
    if (state.pauseAt !== null && t >= state.pauseAt) {
      if (t < state.pauseAt + 1.5) video.pause();
      state.pauseAt = null;
    }
    let idx = -1;
    for (let i = 0; i < segs.length; i++) {
      if (segs[i].start <= t) idx = i;
      else break;
    }
    if (idx === state.active) return;
    state.active = idx;
    list.update();
    if (state.follow && !state.editing) list.scrollToActive();
  };
  if (video) {
    video.addEventListener("timeupdate", onTime);
    onTime();
  }

  teardown = () => {
    video?.removeEventListener("timeupdate", onTime);
    teardown = () => {};
  };

  syncUi();
}
