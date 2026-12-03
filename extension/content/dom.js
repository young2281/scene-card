// youtube.js 다음, 화면 요소 만들기 h(), background에 메시지 보내기 send()

// h("div", { class, onclick }, ...자식) → DOM 요소 (JSX 대신)
// on으로 시작하면 이벤트, 나머지는 HTML 속성
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined));
  return el;
}

// send를 background(토큰을 가지고 있어 서버 요청 대신)에 보내고 응답을 { ok, data | error }로 받는 함수
// chrome.runtime.sendMessage → background의 onMessage로 전달, sendResponse 값이 res로 옴
// 예: const res = await send({ type: MSG.LIST_DECKS })
function send(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (res) => {
      const err = chrome.runtime.lastError; // 연결 끊김 (확장 새로고침 등)
      resolve(err ? { ok: false, error: err.message } : res || { ok: false, error: "응답 없음" });
    });
  });
}
