// content/sidebar/editor.js — 사이드바 [아래]: 카드 다듬기 (문장 · 해석 · 메모 · 구간) + 저장
// buildEditor(ctx) → { el, update, startDraft }
// 쓰는 state: editing · saving · follow · previewEnd · savedCards
// 저장: ＋ → 초안 다듬기 → '저장' → MSG.ADD_CARD (그전엔 서버에 안 감)
// 화면 (12/6 정돈): [높이 손잡이] / 머리(제목) / 몸통(스크롤: 문장 · 해석 · 시작 · 끝 · 메모) / 저장 줄(고정)
//   버튼 규칙: −·＋는 전부 28px 동그라미(.sc-chip) · 작은 버튼은 28px 알약(.sc-pill) · 글자 15/13/12px만

function buildEditor(ctx) {
  const { state, segs, video, videoId, translator } = ctx;

  // ── 입력 칸
  const savedNote = h("span", { class: "sc-note" });
  const enBox = h("textarea", { rows: "2", "aria-label": "영어 문장" });
  const koBox = h("textarea", { rows: "2", "aria-label": "해석", placeholder: "해석 (자동 번역 후 고칠 수 있어요)" }); // 길면 칸 안에서 세로 스크롤
  const memoBox = h("input", { type: "text", "aria-label": "메모", placeholder: "메모" });
  // "AI로 다시 해석" (12/6): 구글 해석이 엉뚱할 때만 누름 → 해석 칸을 AI 결과로 바꿈 (다시 손으로 고칠 수 있음)
  // 해석 칸 오른쪽 아래 작은 "✨ AI" (12/6: 칸 높이를 영어 칸과 맞추려고 글자 줄임). 실패 이유는 저장 줄 위 안내 문구(savedNote)로
  const AI_LABEL = "✨ AI";
  const aiBtn = h("button", { type: "button", class: "sc-pill sc-ai", title: "AI로 다시 해석 (구글 해석이 어색할 때)", "aria-label": "AI로 다시 해석", onclick: () => askAi() }, AI_LABEL);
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
    b.classList.add("sc-pill");
    b.innerHTML = ICON.CLOCK + "지금";
    return b;
  };
  const previewBtn = h("button", { type: "button", class: "sc-pill sc-preview", onclick: () => togglePreview() }); // 저장 줄의 "▶ 구간 듣기"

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
  // −·＋ 사이에 보이는 "0.5초" (간격을 바꾸면 같이 바뀜)
  const stepLabels = [h("span", { class: "sc-step-label" }), h("span", { class: "sc-step-label" })];
  const showStep = () => stepLabels.forEach((el) => { el.textContent = `${step}초`; });
  showStep();
  stepSelect.addEventListener("change", () => {
    step = parseFloat(stepSelect.value);
    showStep();
    try { localStorage.setItem(STEP_KEY, String(step)); } catch { /* 무시 */ }
  });
  const nudgeBtn = (label, aria, which, dir) =>
    h("button", { type: "button", class: "sc-chip", "aria-label": aria, title: aria, onclick: () => nudge(which, dir) }, label);
  const saveBtn = h("button", { type: "button", class: "sc-done", title: "‘저장’을 눌러야 카드가 만들어져요", onclick: () => commit() }, "저장");

  // ── 화면 조립 (12/6 정돈)
  // (−) 이름 (＋) 한 묶음: 빼기 · 이름 · 더하기 순서로 두어 헷갈리지 않게
  const pm = (minus, label, plus) => h("span", { class: "sc-pm" }, minus, label, plus);
  // 시작 · 끝 한 칸: 위에 시간 입력, 아래에 (−) 0.5초 (＋) … 🕒 지금
  const timeCol = (name, box, which, minus, plus, stepLabel) =>
    h(
      "div",
      { class: "sc-time-col" },
      h("label", { class: "sc-time-field" }, h("span", {}, name), box),
      h("div", { class: "sc-nudge" }, pm(minus, stepLabel, plus), nowBtn(which))
    );

  const body = h(
    "div",
    { class: "sc-ed-body" }, // 이 부분만 스크롤 (머리 · 저장 줄은 고정)
    // 영어 문장 (문장 붙이기 · 빼기 버튼은 제목 줄로 옮김, 12/6)
    h("div", { class: "sc-field sc-field-en" }, enBox),
    // 해석 + 칸 오른쪽 아래 모서리에 AI 버튼
    h("div", { class: "sc-field sc-field-ko" }, koBox, h("div", { class: "sc-ai-row" }, aiBtn)),
    h(
      "div",
      { class: "sc-times" },
      timeCol("시작", startBox, "s", nudgeBtn("−", "시작을 앞으로 (더 일찍)", "s", -1), nudgeBtn("＋", "시작을 뒤로 (더 늦게)", "s", 1), stepLabels[0]),
      timeCol("끝", endBox, "e", nudgeBtn("−", "끝을 앞으로 (더 일찍)", "e", -1), nudgeBtn("＋", "끝을 뒤로 (더 늦게)", "e", 1), stepLabels[1])
    ),
    badTime,
    h("div", { class: "sc-ko" }, memoBox) // 메모는 자주 안 써서 맨 아래
  );

  const el = h(
    "div",
    { class: "sc-editor", role: "group", "aria-label": "카드 다듬기" },
    // 제목 줄: 카드 다듬기 … (−) 윗 문장 (＋) (−) 아래 문장 (＋) ✕   (좁으면 버튼이 다음 줄로)
    h(
      "div",
      { class: "sc-ed-head" },
      h("strong", {}, "카드 다듬기"),
      h("div", { class: "sc-attach" }, pm(firstBtn, h("span", {}, "윗 문장"), prevBtn), pm(lastBtn, h("span", {}, "아래 문장"), nextBtn)),
      h("button", { type: "button", class: "sc-close", "aria-label": "닫기 (저장 안 함)", onclick: () => cancelDraft() }, "×")
    ),
    body,
    h(
      "div",
      { class: "sc-ed-foot" }, // 저장 줄: 스크롤해도 항상 보임
      savedNote, // 안내 · 결과 문구 (있을 때만 버튼들 위 한 줄로 보임)
      previewBtn,
      h("label", { class: "sc-pill sc-step-pill" }, h("span", {}, "간격"), stepSelect),
      h("button", { type: "button", class: "sc-undo", title: "고친 내용을 처음 상태로 되돌려요", onclick: () => resetDraft() }, "초기화"),
      h("span", { class: "sc-grow" }),
      saveBtn
    )
  );
  enableEditorResize(el); // 맨 위 손잡이로 높이 조절 (content/resize.js)

  // ── 초안 다루기 (＋ / ✓ → 초안만 열림)
  function startDraft(i) {
    stopPreview();
    cancelRetranslate();
    const seg = segs[i];
    // koAuto: 해석 칸이 자동 번역 상태인지 (직접 고치면 false)
    state.editing = { origin: i, ids: [i], en: seg.text, ko: "", koAuto: true, memo: "", s: seg.start, e: seg.end };
    // 12/7: ＋ 누르면 그 문장이 끝날 때 영상 멈춤 (이미 지나간 문장이면 바로 멈춤, 멈춰 있으면 그대로)
    state.pauseAt = null;
    if (video && !video.paused) {
      if (video.currentTime >= seg.end) video.pause();
      else state.pauseAt = seg.end;
    }
    state.follow = false;
    enBox.value = seg.text;
    koBox.value = "";
    memoBox.value = "";
    startBox.value = fmt(seg.start);
    endBox.value = fmt(seg.end);
    startBox.parentElement.classList.remove("bad");
    endBox.parentElement.classList.remove("bad");
    badTime.hidden = true;
    savedNote.textContent = ""; // "‘저장’을 눌러야 카드가 만들어져요"는 저장 버튼 title로 (줄 아끼려고)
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
    cancelRetranslate();
    state.pauseAt = null; // 12/7: 닫으면 멈춤 예약 취소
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
    setWaiting(true); // 번역이 올 때까지 저장 막음 (옛 해석으로 저장되지 않게)
    translator
      .translate(text)
      .then((ko) => {
        if (state.editing !== card || !card.koAuto || card.en !== text) return; // 그사이 바뀌었으면 무시
        card.ko = ko;
        koBox.value = ko;
        card.lastTranslated = text.trim(); // 지금 해석이 어떤 문장에서 나왔는지
      })
      .catch((err) => {
        if (state.editing === card) koBox.placeholder = `번역 실패: ${err.message} · 직접 적어 주세요`;
      })
      .finally(() => {
        if (state.editing === card && card.en === text && retranslateTimer === undefined) setWaiting(false); // 더 새 요청 · 예약이 없을 때만 풂
      });
  }

  // ── AI로 다시 해석: 지금 영어 문장으로 한 번 물어봄. 구글 번역을 기다리는 중 · 이미 묻는 중이면 안 함
  function askAi() {
    const card = state.editing;
    const text = card?.en.trim();
    if (!card || !text || card.waiting || card.aiBusy) return;
    card.aiBusy = true;
    aiBtn.textContent = "해석 중…";
    aiBtn.setAttribute("aria-busy", "true");
    translator
      .translateAi(text)
      .then((ko) => {
        if (state.editing !== card || card.en.trim() !== text) return; // 그사이 문장이 바뀌었으면 무시
        card.ko = ko;
        koBox.value = ko;
        card.koAuto = false; // 영어를 다시 고치기 전까진 구글 번역이 덮어쓰지 않게
      })
      .catch((err) => {
        if (state.editing === card) savedNote.textContent = `AI 해석 실패: ${err.message}`;
      })
      .finally(() => {
        card.aiBusy = false;
        aiBtn.textContent = AI_LABEL;
        aiBtn.removeAttribute("aria-busy");
      });
  }

  // ── 영어를 고치면 다시 번역 (입력을 멈추고 1초 뒤 · 칸을 떠나면 바로)
  const RETRANSLATE_MS = 1000;
  let retranslateTimer; // 예약된 번역 (없으면 undefined)

  // 예약이 있으면 지금 바로 번역
  function translateNow() {
    if (retranslateTimer === undefined) return;
    clearTimeout(retranslateTimer);
    retranslateTimer = undefined;
    if (!state.editing) return;
    state.editing.koAuto = true; // 영어가 바뀌었으니 해석은 새 번역으로 (직접 고친 해석도 덮어씀)
    fillDraftTranslation();
  }

  function cancelRetranslate() {
    clearTimeout(retranslateTimer);
    retranslateTimer = undefined;
  }

  // 번역을 기다리는 중이면 저장 버튼을 막고 문구를 바꿈
  function setWaiting(on) {
    if (!state.editing) return;
    state.editing.waiting = on;
    if (state.saving) return; // 저장 중 문구는 commit이 관리
    saveBtn.disabled = on;
    saveBtn.textContent = on ? "번역 기다리는 중…" : "저장";
  }

  // ── 저장: 여기서 처음 서버로 (카드 + 덱 넣기는 서버가 한 트랜잭션)
  async function commit() {
    const card = state.editing;
    if (!card || state.saving || card.waiting) return; // 번역 기다리는 중엔 저장 안 함
    const s = parseT(startBox.value);
    const e = parseT(endBox.value);
    if (s === null || e === null || e <= s || !card.en.trim()) {
      badTime.hidden = false;
      return;
    }
    state.saving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = "저장 중…";
    const slow = setTimeout(() => (saveBtn.textContent = "서버 깨우는 중…"), 10_000); // 12/7: 잠든 서버면 30초+ 걸림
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
    clearTimeout(slow);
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
    state.pauseAt = null; // 12/7: 저장하면 멈춤 예약 취소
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
    cancelRetranslate();
    card.koAuto = true; // 문장이 바뀌었으니 해석도 새로 (직접 고친 해석도 덮어씀)
    fillDraftTranslation();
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
    state.pauseAt = null; // 12/7: 구간 듣기가 멈춤을 맡음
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
  // 영어 칸: 칠 때마다 예약을 다시 잡고, 1초 동안 안 치면 번역 (한 글자마다 요청하지 않게)
  // 칸을 떠나면(blur) 1초를 안 기다리고 바로 번역. 기다리는 동안 해석 칸은 "번역 중…", 저장은 막힘
  enBox.addEventListener("input", () => {
    const card = state.editing;
    if (!card) return;
    card.en = enBox.value;
    cancelRetranslate();
    const en = card.en.trim();
    if (!en || en === card.lastTranslated) {
      koBox.value = card.ko; // 원래 문장으로 돌아옴 → 요청 없이 해석도 되돌림
      setWaiting(false);
      return;
    }
    koBox.value = "";
    koBox.placeholder = "번역 중…";
    setWaiting(true);
    retranslateTimer = setTimeout(translateNow, RETRANSLATE_MS);
  });
  enBox.addEventListener("blur", translateNow);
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
    const opening = el.hidden && !!d; // 닫혀 있다가 지금 열림
    el.hidden = !d;
    if (!d) return;
    if (opening) ensureEditorRoom(el); // 12/7: 사이드바가 낮으면 다듬기 자리만큼 늘림 (content/resize.js)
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
    previewBtn.innerHTML = playing ? `${ICON.STOP}멈추기` : `${ICON.PLAY}구간 듣기`; // 아이콘 + 글자 (가로)
    previewBtn.title = playing ? "구간 재생 멈추기" : "이 구간만 듣기 · 끝나면 멈춰요";
    previewBtn.setAttribute("aria-label", previewBtn.title);
  }

  return { el, update, startDraft };
}
