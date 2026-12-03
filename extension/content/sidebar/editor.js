// content/sidebar/editor.js — 사이드바 [아래]: 카드 다듬기 (문장 · 해석 · 메모 · 구간) + 저장
// buildEditor(ctx) → { el, update, startDraft }
// 쓰는 state: editing · saving · follow · previewEnd · savedCards
// 저장: ＋ → 초안 다듬기 → '저장' → MSG.ADD_CARD (그전엔 서버에 안 감)

function buildEditor(ctx) {
  const { state, segs, video, videoId, translator } = ctx;

  // ── 입력 칸
  const savedNote = h("span", { class: "sc-note" });
  const enBox = h("textarea", { rows: "2", "aria-label": "영어 문장" });
  const koBox = h("input", { type: "text", "aria-label": "해석", placeholder: "해석 (자동 번역 후 고칠 수 있어요)" });
  const memoBox = h("input", { type: "text", "aria-label": "메모", placeholder: "메모 (예: come off : ~한 느낌을 주다)" });
  const startBox = h("input", { type: "text", inputmode: "decimal", "aria-label": "시작 시간" });
  const endBox = h("input", { type: "text", inputmode: "decimal", "aria-label": "끝 시간" });
  const badTime = h("span", { class: "sc-bad" }, "0:56.5처럼 입력해 주세요 · 끝이 시작보다 뒤여야 해요");
  badTime.hidden = true;

  // ── 문장 붙이기 · 빼기
  const chip = (label, aria, onclick) => h("button", { type: "button", class: "sc-chip", "aria-label": aria, title: aria, onclick }, label);
  const prevBtn = chip("＋", "윗 문장 붙이기", () => attach(-1));
  const firstBtn = chip("−", "맨 윗 문장 빼기", () => detach(-1));
  const nextBtn = chip("＋", "아래 문장 붙이기", () => attach(1));
  const lastBtn = chip("−", "맨 아래 문장 빼기", () => detach(1));

  // "지금": 영상 현재 시간으로 시작(s) · 끝(e)
  const nowBtn = (which) => {
    const b = h("button", { type: "button", class: "sc-now", title: "영상의 지금 시간으로", onclick: () => {
      const d = state.editing;
      if (!d || !video) return;
      const v = Math.round(video.currentTime * 10) / 10;
      if (which === "s" && v < d.e) setTimes(v, d.e);
      if (which === "e" && v > d.s) setTimes(d.s, v);
    } });
    b.innerHTML = ICON.CLOCK + "지금";
    return b;
  };
  const previewBtn = h("button", { type: "button", class: "sc-preview", onclick: () => togglePreview() });

  // ── 시작 · 끝 [−][+]: 간격만큼 움직이고 바로 2초 들려줌 (간격은 기억)
  const STEP_KEY = "sc-nudge-step";
  const STEPS = [0.5, 1, 2, 3, 5];
  const LISTEN_SEC = 2;
  let step = 3;
  try {
    const savedStep = parseFloat(localStorage.getItem(STEP_KEY) || "");
    if (STEPS.includes(savedStep)) step = savedStep;
  } catch { /* 무시 */ }
  const stepSelect = h(
    "select",
    { class: "sc-step", "aria-label": "조절 간격", title: "버튼 한 번에 움직이는 시간" },
    STEPS.map((v) => h("option", { value: String(v), selected: v === step }, `${v}초`))
  );
  stepSelect.addEventListener("change", () => {
    step = parseFloat(stepSelect.value);
    try { localStorage.setItem(STEP_KEY, String(step)); } catch { /* 무시 */ }
  });
  const nudgeBtn = (label, aria, which, dir) =>
    h("button", { type: "button", class: "sc-chip", "aria-label": aria, title: aria, onclick: () => nudge(which, dir) }, label);
  const saveBtn = h("button", { type: "button", class: "sc-done", onclick: () => commit() }, "저장");

  // ── 화면 조립
  const el = h(
    "div",
    { class: "sc-editor", role: "group", "aria-label": "카드 다듬기" },
    h("div", { class: "sc-ed-head" }, h("strong", {}, "카드 다듬기"), savedNote, h("button", { type: "button", class: "sc-close", "aria-label": "닫기 (저장 안 함)", onclick: () => cancelDraft() }, "×")),
    enBox,
    h("div", { class: "sc-attach" }, h("span", {}, "윗 문장"), prevBtn, firstBtn, h("i", { class: "sc-sep" }), h("span", {}, "아래 문장"), nextBtn, lastBtn),
    h("div", { class: "sc-ko" }, koBox),
    h("div", { class: "sc-ko" }, memoBox),
    h(
      "div",
      { class: "sc-times" },
      h("label", { class: "sc-time-field" }, h("span", {}, "시작"), startBox, nowBtn("s")),
      h("span", { class: "sc-dash" }, "–"),
      h("label", { class: "sc-time-field" }, h("span", {}, "끝"), endBox, nowBtn("e")),
      previewBtn
    ),
    badTime,
    h(
      "div",
      { class: "sc-nudge" },
      h("span", {}, "시작"),
      nudgeBtn("−", "시작을 앞으로 (더 일찍)", "s", -1),
      nudgeBtn("＋", "시작을 뒤로 (더 늦게)", "s", 1),
      h("i", { class: "sc-sep" }),
      h("span", {}, "끝"),
      nudgeBtn("−", "끝을 앞으로 (더 일찍)", "e", -1),
      nudgeBtn("＋", "끝을 뒤로 (더 늦게)", "e", 1),
      h("span", { class: "sc-grow" }),
      h("span", {}, "간격"),
      stepSelect
    ),
    h(
      "div",
      { class: "sc-ed-foot" },
      h("button", { type: "button", class: "sc-undo", title: "고친 내용을 처음 상태로 되돌려요", onclick: () => resetDraft() }, "초기화"),
      h("span", { class: "sc-grow" }),
      saveBtn
    )
  );

  // ── 초안 다루기 (＋ / ✓ → 초안만 열림)
  function startDraft(i) {
    stopPreview();
    const seg = segs[i];
    // koAuto: 해석 칸이 자동 번역 상태인지 (직접 고치면 false)
    state.editing = { origin: i, ids: [i], en: seg.text, ko: "", koAuto: true, memo: "", s: seg.start, e: seg.end };
    state.follow = false;
    enBox.value = seg.text;
    koBox.value = "";
    memoBox.value = "";
    startBox.value = fmt(seg.start);
    endBox.value = fmt(seg.end);
    startBox.parentElement.classList.remove("bad");
    endBox.parentElement.classList.remove("bad");
    badTime.hidden = true;
    savedNote.textContent = "‘저장’을 눌러야 카드가 만들어져요";
    ctx.syncUi();
    fillDraftTranslation();
  }

  // 초기화: 처음 한 줄 상태로
  function resetDraft() {
    if (!state.editing) return;
    startDraft(state.editing.origin);
    savedNote.textContent = "처음 상태로 되돌렸어요";
  }

  function cancelDraft() {
    stopPreview();
    state.editing = null;
    state.follow = true;
    ctx.syncUi();
    ctx.scrollToActive();
  }

  // 해석 칸 자동 채우기 (직접 고쳤으면 안 덮어씀)
  function fillDraftTranslation() {
    const card = state.editing;
    if (!card || !card.koAuto) return;
    const text = card.en;
    koBox.placeholder = "번역 중…";
    translator
      .translate(text)
      .then((ko) => {
        if (state.editing !== card || !card.koAuto || card.en !== text) return; // 그사이 바뀌었으면 무시
        card.ko = ko;
        koBox.value = ko;
      })
      .catch((err) => {
        if (state.editing === card) koBox.placeholder = `번역 실패: ${err.message} · 직접 적어 주세요`;
      });
  }

  // ── 저장: 여기서 처음 서버로 (카드 + 덱 넣기는 서버가 한 트랜잭션)
  async function commit() {
    const card = state.editing;
    if (!card || state.saving) return;
    const s = parseT(startBox.value);
    const e = parseT(endBox.value);
    if (s === null || e === null || e <= s || !card.en.trim()) {
      badTime.hidden = false;
      return;
    }
    state.saving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = "저장 중…";
    const deckId = ctx.selectedDeckId(); // undefined = 정리 안 된 카드
    const res = await send({
      type: MSG.ADD_CARD,
      payload: {
        videoId,
        original: card.en.trim(),
        translation: card.ko,
        memo: card.memo,
        startSeconds: card.s,
        endSeconds: card.e,
        deckId,
      },
    });
    state.saving = false;
    saveBtn.disabled = false;
    saveBtn.textContent = "저장";
    if (!res.ok) {
      if (res.error === "login_required") {
        // 팝업 열기 시도, 실패하면 아이콘 안내
        const opened = await send({ type: MSG.OPEN_LOGIN });
        savedNote.textContent = opened.ok
          ? "확장 로그인이 필요해요 — 위에 로그인 창을 열었어요. 로그인 후 다시 저장해 주세요."
          : "확장 로그인이 필요해요 — 툴바의 SceneCard 아이콘을 눌러 로그인한 뒤 다시 저장해 주세요.";
      } else {
        savedNote.textContent = `저장 실패: ${res.error}`; // 서버가 보낸 이유 그대로
      }
      return;
    }
    const savedCard = res.data.card; // { card }
    if (deckId !== undefined) ctx.say(`‘${ctx.deckName(deckId) ?? "덱"}’에 저장했어요`);
    else ctx.say("‘정리 안 된 카드’로 저장했어요 · 웹에서 덱으로 옮길 수 있어요");
    const saved = { ...card, serverId: savedCard.id };
    saved.ids.forEach((i) => state.savedCards.set(i, [...(state.savedCards.get(i) || []), saved]));
    stopPreview();
    state.editing = null;
    state.follow = true;
    ctx.syncUi();
    ctx.scrollToActive();
  }

  // 윗(-1) · 아래(+1) 문장 붙이기
  function attach(dir) {
    const card = state.editing;
    if (!card) return;
    const idx = dir < 0 ? Math.min(...card.ids) - 1 : Math.max(...card.ids) + 1;
    if (idx < 0 || idx >= segs.length) return;
    const seg = segs[idx];
    if (dir < 0) {
      card.ids.unshift(idx);
      card.en = `${seg.text} ${card.en}`;
      card.s = seg.start;
    } else {
      card.ids.push(idx);
      card.en = `${card.en} ${seg.text}`;
      card.e = seg.end;
    }
    afterShapeChange(card);
  }

  // 맨 윗(-1) · 맨 아래(+1) 문장 빼기 (최소 한 줄)
  function detach(dir) {
    const card = state.editing;
    if (!card || card.ids.length < 2) return;
    if (dir < 0) {
      const gone = segs[card.ids.shift()];
      if (card.en.startsWith(`${gone.text} `)) card.en = card.en.slice(gone.text.length + 1);
      card.s = segs[card.ids[0]].start;
    } else {
      const gone = segs[card.ids.pop()];
      if (card.en.endsWith(` ${gone.text}`)) card.en = card.en.slice(0, -(gone.text.length + 1));
      card.e = segs[card.ids[card.ids.length - 1]].end;
    }
    afterShapeChange(card);
  }

  function afterShapeChange(card) {
    enBox.value = card.en;
    fillDraftTranslation(); // 해석도 다시
    startBox.value = fmt(card.s);
    endBox.value = fmt(card.e);
    badTime.hidden = true;
    ctx.syncUi();
  }

  // ── 구간 시간
  function setTimes(s, e) {
    state.editing.s = s;
    state.editing.e = e;
    startBox.value = fmt(s);
    endBox.value = fmt(e);
    badTime.hidden = true;
  }

  // 직접 입력: 형식 맞고 끝 > 시작일 때만 반영
  function onTimeInput() {
    if (!state.editing) return;
    const s = parseT(startBox.value);
    const e = parseT(endBox.value);
    const ok = s !== null && e !== null && e > s;
    badTime.hidden = ok;
    startBox.parentElement.classList.toggle("bad", s === null || !ok);
    endBox.parentElement.classList.toggle("bad", e === null || !ok);
    if (ok) {
      state.editing.s = s;
      state.editing.e = e;
    }
  }

  // which: "s"(시작) | "e"(끝), dir: -1 | +1
  const round1 = (v) => Math.round(v * 10) / 10; // 0.1초 단위
  function nudge(which, dir) {
    if (!state.editing) return;
    const { s, e } = state.editing;
    const maxT = video && Number.isFinite(video.duration) ? video.duration : Infinity; // 생방송은 길이 모름
    if (which === "s") {
      const ns = round1(Math.min(e - 0.1, Math.max(0, s + dir * step))); // 0초 ~ 끝 직전까지만
      if (ns === s) return;
      setTimes(ns, e);
      playSnippet(ns, Math.min(ns + LISTEN_SEC, e)); // 새 시작점부터 2초
    } else {
      const ne = round1(Math.max(s + 0.1, Math.min(maxT, e + dir * step))); // 시작 직후 ~ 영상 끝까지만
      if (ne === e) return;
      setTimes(s, ne);
      playSnippet(Math.max(s, ne - LISTEN_SEC), ne); // 새 끝 2초 전부터 끝까지
    }
  }

  // ── 구간 재생 (멈춤은 sidebar.js의 onTime이 state.previewEnd를 보고 처리)
  function playSnippet(from, to) {
    if (!video) return;
    video.currentTime = from;
    state.previewEnd = to;
    video.play();
    ctx.syncUi();
  }
  function togglePreview() {
    if (!video || !state.editing) return;
    if (state.previewEnd !== null) {
      stopPreview();
      video.pause();
      return;
    }
    playSnippet(state.editing.s, state.editing.e);
  }
  function stopPreview() {
    state.previewEnd = null;
    ctx.syncUi();
  }

  // 입력 → 초안에 반영
  enBox.addEventListener("input", () => { if (state.editing) state.editing.en = enBox.value; });
  koBox.addEventListener("input", () => {
    if (!state.editing) return;
    state.editing.ko = koBox.value;
    state.editing.koAuto = false; // 이제 자동 번역으로 안 덮어씀
  });
  memoBox.addEventListener("input", () => { if (state.editing) state.editing.memo = memoBox.value; });
  startBox.addEventListener("input", onTimeInput);
  endBox.addEventListener("input", onTimeInput);

  // ── state → 화면
  function update() {
    const d = state.editing;
    el.hidden = !d;
    if (!d) return;
    const first = Math.min(...d.ids);
    const last = Math.max(...d.ids);
    const can = (idx) => idx >= 0 && idx < segs.length;
    const set = (btn, on) => btn.setAttribute("aria-disabled", String(!on));
    set(prevBtn, can(first - 1));
    set(nextBtn, can(last + 1));
    set(firstBtn, d.ids.length > 1);
    set(lastBtn, d.ids.length > 1);
    const playing = state.previewEnd !== null;
    previewBtn.classList.toggle("on", playing);
    previewBtn.innerHTML = playing ? ICON.STOP : ICON.PLAY;
    previewBtn.title = playing ? "구간 재생 멈추기" : "이 구간만 듣기 · 끝나면 멈춰요";
    previewBtn.setAttribute("aria-label", previewBtn.title);
  }

  return { el, update, startDraft };
}
