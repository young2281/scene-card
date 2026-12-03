// content/sidebar/list.js — 사이드바 [가운데]: 자막 줄 목록 (시간 · 문장 · 해석 · ＋/✓) + "현재 장면으로" 버튼
// buildList(ctx) → { el, followBtn, update, scrollToActive }
// 쓰는 state: savedCards · editing · follow · active · open

function buildList(ctx) {
  const { state, segs, video, translator } = ctx;
  const el = h("div", { class: "sc-list" });
  const rows = []; // 줄마다 DOM 참조 (상태 아님)
  const transFailed = new Map(); // 줄 번호 → 번역 실패 이유 (이 목록에서만 씀)

  // ── 줄 만들기
  segs.forEach((seg, i) => {
    const timeBtn = h("button", { type: "button", class: "sc-time-btn", "aria-label": `${seg.time}로 이동`, title: `${seg.time}부터 재생`, onclick: () => {
      if (video) video.currentTime = seg.start;
      state.follow = true;
      ctx.syncUi();
      scrollToActive();
    } }, seg.time);
    const text = h("span", { class: "sc-text" }, seg.text);
    const transBtn = h("button", { type: "button", class: "sc-trans-btn", onclick: () => {
      if (state.open.has(i)) state.open.delete(i);
      else {
        state.open.add(i);
        // 펼칠 때 번역 가져오기, 끝나면 다시 그림
        transFailed.delete(i);
        translator
          .translate(seg.text)
          .catch((err) => {
            transFailed.set(i, err.message);
            console.warn("[SceneCard] 번역 실패:", err.message); // F12 콘솔
          })
          .finally(update);
      }
      update();
    } });
    transBtn.innerHTML = `해석 ${ICON.CHEV}`;
    const saveBtn = h("button", { type: "button", class: "sc-save", onclick: () => {
      // ✓를 다시 눌러도 새 초안 (같은 문장 카드 하나 더)
      const e = state.editing;
      if (e && e.ids.length === 1 && e.ids[0] === i) return;
      ctx.startDraft(i);
    } });
    const koBlock = h("div", { class: "sc-ko-block" });
    const row = h("div", { class: "sc-row", id: `sc-ln-${i}` }, h("div", { class: "sc-main" }, timeBtn, text, transBtn, saveBtn), koBlock);
    el.append(row);
    rows.push({ row, transBtn, saveBtn, koBlock, i });
  });

  // 따라가기를 끈 뒤에 나타나는 버튼
  const followBtn = h("button", { type: "button", class: "sc-follow", onclick: () => {
    state.follow = true;
    ctx.syncUi();
    scrollToActive();
  } }, "현재 장면으로 ");
  followBtn.insertAdjacentHTML("beforeend", ICON.DOWN);

  // 목록을 직접 스크롤하면 자동 따라가기 끔
  const onWheel = () => {
    if (state.follow) {
      state.follow = false;
      ctx.syncUi();
    }
  };
  el.addEventListener("wheel", onWheel, { passive: true });
  el.addEventListener("touchmove", onWheel, { passive: true });

  // ── state → 화면
  function update() {
    rows.forEach(({ row, transBtn, saveBtn, koBlock, i }) => {
      const cards = state.savedCards.get(i) || [];
      const card = cards[cards.length - 1];
      const inEdit = !!state.editing && state.editing.ids.includes(i);
      row.classList.toggle("sc-active", i === state.active && !inEdit);
      row.classList.toggle("sc-inedit", inEdit);
      const isOpen = state.open.has(i);
      transBtn.classList.toggle("open", isOpen);
      transBtn.setAttribute("aria-expanded", String(isOpen));
      // ✓ = 저장됨, 다듬는 중은 ＋
      const isSaved = !!card && !inEdit;
      saveBtn.classList.toggle("saved", isSaved);
      saveBtn.innerHTML = isSaved ? ICON.CHECK : ICON.PLUS;
      saveBtn.setAttribute("aria-label", isSaved ? "저장됨 · 같은 문장으로 카드 하나 더 만들기" : "카드로 만들기");
      saveBtn.title = isSaved ? "저장됨 · 눌러서 카드 하나 더 만들기" : "눌러서 카드 만들기";
      koBlock.hidden = !isOpen;
      if (isOpen) {
        // 저장한 해석 → 자동 번역 → 실패 · 로딩
        const auto = translator.cached(segs[i].text);
        koBlock.textContent =
          card && card.ko ? card.ko
          : auto !== undefined ? auto
          : transFailed.has(i) ? `번역을 가져오지 못했어요 (${transFailed.get(i)}). ＋를 눌러 직접 적을 수 있어요.`
          : "번역 중…";
      }
    });
    followBtn.hidden = state.follow || !!state.editing;
  }

  // 지금 재생 중인 줄이 목록 위쪽 1/3에 오게
  function scrollToActive() {
    const r = rows[state.active];
    if (!r) return;
    el.scrollTo({ top: Math.max(0, r.row.offsetTop - el.clientHeight / 3), behavior: "smooth" });
  }

  return { el, followBtn, update, scrollToActive };
}
