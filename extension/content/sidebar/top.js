// content/sidebar/top.js — 사이드바 [위]: 제목 · 저장할 덱 고르기 · 새 덱 만들기 · 안내 문구
// buildTop(ctx) → { el, say, selectedDeckId, deckName }
// state를 안 써서 update()가 없음 (덱 목록은 이 안에서만 바뀜)

function buildTop(ctx) {
  const DECK_KEY = "sc-last-deck"; // 마지막으로 고른 덱 기억
  const HINT = "＋를 누르면 아래에서 카드를 다듬고, ‘저장’을 눌러야 저장돼요.";
  const NEW_DECK = "__new__"; // 덱 id와 안 겹치는 값

  const deckNames = new Map(); // 덱 id → 제목 (저장 후 안내용)
  let lastDeckValue = ""; // 새 덱 만들기를 취소하면 되돌릴 값

  const close = h("button", { class: "sc-close", type: "button", "aria-label": "닫기", onclick: () => ctx.close() }, "×");
  const deckSelect = h("select", { disabled: true, "aria-label": "저장할 덱" }, h("option", { value: "" }, "정리 안 된 카드"));
  const hint = h("span", { class: "sc-hint" }, HINT);

  // 자막 언어 짐작: 한글이 영어보다 많은 줄이 절반을 넘으면 한국어 자막
  // 유튜브 언어가 한국어면 영어 영상도 자막이 한국어로 번역돼서 옴 → 프로필 언어를 바꾸라고 안내
  const count = (text, re) => (text.match(re) || []).length;
  const koLines = ctx.segs.filter((s) => count(s.text, /[가-힣]/g) > count(s.text, /[A-Za-z]/g)).length;
  const isKorean = ctx.segs.length > 0 && koLines / ctx.segs.length > 0.5;
  const langWarn = h("p", { class: "sc-warn" }, "자막이 한국어로 받아졌어요. 영어 영상이라면 유튜브 프로필 → 언어를 English로 바꾸고, 영상을 새로고침한 뒤 다시 추출해 주세요.");
  langWarn.hidden = !isKorean;

  // 5초 동안 안내 바꾸기
  let hintTimer;
  function say(text) {
    hint.textContent = text;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => (hint.textContent = HINT), 5000);
  }

  // ── 새 덱 만들기: 입력 줄 → MSG.CREATE_DECK → 목록에 넣고 골라 둠 (prompt()는 유튜브를 멈춰서 안 씀)
  const newDeckOption = h("option", { value: NEW_DECK }, "＋ 새 덱 만들기…");
  const newDeckInput = h("input", { type: "text", maxlength: "100", placeholder: "새 덱 이름", "aria-label": "새 덱 이름" });
  const newDeckBtn = h("button", { type: "button", class: "sc-newdeck-ok", onclick: () => createDeck() }, "만들기");
  const newDeckRow = h(
    "div",
    { class: "sc-newdeck" },
    newDeckInput,
    newDeckBtn,
    h("button", { type: "button", class: "sc-newdeck-cancel", "aria-label": "새 덱 만들기 취소", onclick: () => closeNewDeck() }, "취소")
  );
  newDeckRow.hidden = true;

  // 새 덱 주제 (선택): 서버 decks.service.ts CATEGORIES와 같은 값. 확장은 웹 코드를 못 가져와서 여기 둠
  const CATEGORIES = [
    ["daily", "일상·여행"],
    ["movie", "영화·드라마"],
    ["business", "회의·비즈니스"],
    ["news", "뉴스·교양"],
    ["talk", "인터뷰·팟캐스트"],
  ];
  let newDeckCategory = ""; // 고른 주제 (안 고르면 "")
  const topicChips = CATEGORIES.map(([value, label]) =>
    h("button", { type: "button", class: "sc-topic", "aria-pressed": "false", onclick: () => pickTopic(value) }, label)
  );
  const topicRow = h("div", { class: "sc-topics", role: "group", "aria-label": "새 덱 주제" }, h("span", {}, "주제 (선택)"), ...topicChips);
  topicRow.hidden = true;
  // 같은 칩을 한 번 더 누르면 해제
  function pickTopic(value) {
    newDeckCategory = newDeckCategory === value ? "" : value;
    topicChips.forEach((b, i) => b.setAttribute("aria-pressed", String(CATEGORIES[i][0] === newDeckCategory)));
  }

  function rememberDeck(value) {
    try { localStorage.setItem(DECK_KEY, value); } catch { /* 저장 못 해도 무시 */ }
  }
  function closeNewDeck() {
    newDeckRow.hidden = true;
    topicRow.hidden = true;
    newDeckInput.value = "";
    pickTopic(""); // 주제도 초기화
    deckSelect.value = lastDeckValue; // 원래 덱으로
  }
  async function createDeck() {
    const title = newDeckInput.value.trim();
    if (!title) return newDeckInput.focus();
    newDeckBtn.disabled = true;
    newDeckBtn.textContent = "만드는 중…";
    const res = await send({ type: MSG.CREATE_DECK, payload: { title, category: newDeckCategory || undefined } }); // 주제는 고른 경우만
    newDeckBtn.disabled = false;
    newDeckBtn.textContent = "만들기";
    if (!res.ok) {
      say(res.error === "login_required" ? "확장 로그인이 필요해요 · 툴바의 SceneCard 아이콘을 눌러 로그인해 주세요" : `덱을 만들지 못했어요: ${res.error}`);
      return;
    }
    const deck = res.data.deck; // { deck }
    deckNames.set(deck.id, deck.title);
    deckSelect.insertBefore(h("option", { value: String(deck.id) }, deck.title), newDeckOption); // "새 덱" 위에
    lastDeckValue = String(deck.id);
    closeNewDeck(); // 새 덱이 골라짐
    rememberDeck(lastDeckValue);
    say(`‘${deck.title}’ 덱을 만들었어요 · 이제 저장하면 여기로 들어가요`);
  }
  newDeckInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") createDeck();
    if (e.key === "Escape") closeNewDeck();
    e.stopPropagation(); // 입력 중 유튜브 단축키 막기
  });

  deckSelect.addEventListener("change", () => {
    if (deckSelect.value === NEW_DECK) {
      newDeckRow.hidden = false;
      topicRow.hidden = false;
      newDeckInput.focus();
      return;
    }
    lastDeckValue = deckSelect.value;
    newDeckRow.hidden = true;
    topicRow.hidden = true;
    rememberDeck(deckSelect.value);
  });

  // 덱 목록 불러오기 → { decks: [{ deck, … }] }
  (async () => {
    // 12/7: 잠든 서버면 첫 요청이 30초+ → 10초 넘으면 안내 (이 요청이 서버를 깨우는 역할도 함)
    const slow = setTimeout(() => (hint.textContent = "서버를 깨우는 중이에요 · 처음엔 30초쯤 걸려요"), 10_000);
    const res = await send({ type: MSG.LIST_DECKS });
    clearTimeout(slow);
    if (hint.textContent.startsWith("서버를 깨우는 중")) hint.textContent = HINT;
    const decks = res.ok ? res.data?.decks : null;
    if (!Array.isArray(decks)) {
      if (res.error === "login_required") return say("확장 로그인이 필요해요 · 툴바의 SceneCard 아이콘을 눌러 로그인해 주세요");
      return say("덱 목록을 불러오지 못했어요 · ‘정리 안 된 카드’로 저장돼요");
    }
    decks.forEach(({ deck }) => {
      deckNames.set(deck.id, deck.title);
      const label = deck.isSaved ? `${deck.title} (저장한 덱)` : deck.title;
      deckSelect.append(h("option", { value: String(deck.id) }, label));
    });
    let last = "";
    try { last = localStorage.getItem(DECK_KEY) || ""; } catch { /* 무시 */ }
    if ([...deckSelect.options].some((o) => o.value === last)) deckSelect.value = last; // 지워진 덱 무시
    lastDeckValue = deckSelect.value;
    deckSelect.append(newDeckOption); // 로그인돼 있을 때만
    deckSelect.disabled = false;
  })();

  const el = h(
    "div",
    { class: "sc-top" },
    h("div", { class: "sc-title-row" }, h("h2", {}, "스크립트"), h("span", { class: "sc-sub" }, isKorean ? "한국어 자막" : "English"), close),
    h("label", { class: "sc-deck" }, h("span", {}, "저장할 덱"), deckSelect),
    newDeckRow,
    topicRow,
    hint,
    langWarn
  );

  return {
    el,
    say,
    // 고른 덱 id (정리 안 된 카드 · 새 덱 입력 중이면 undefined)
    selectedDeckId: () => (deckSelect.value && deckSelect.value !== NEW_DECK ? Number(deckSelect.value) : undefined),
    deckName: (id) => deckNames.get(id),
  };
}
