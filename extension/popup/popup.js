// 툴바 팝업: 로그인 · 로그아웃 · 문장 추출
// 열 때마다 처음부터 실행됨 → 상태(토큰)는 background storage에 있음
const viewMain = document.getElementById("view-main");
const viewLogin = document.getElementById("view-login");
const form = document.getElementById("form");
const statusEl = document.getElementById("status");
const msg = document.getElementById("msg");
const logoutBtn = document.getElementById("logout");
const submitBtn = document.getElementById("submit");
const emailEl = document.getElementById("email");
const passwordEl = document.getElementById("password");
const extractBtn = document.getElementById("extract");

// background에 보내고 응답 받기
const send = (message) =>
  new Promise((resolve) =>
    chrome.runtime.sendMessage(message, (res) => {
      const err = chrome.runtime.lastError; // 연결 끊김 등
      resolve(err ? { ok: false, error: err.message } : res);
    }),
  );

// 지금 탭의 content에 보내기 (실패하면 { ok: false, error })
const sendToTab = (tabId, message) =>
  new Promise((resolve) =>
    chrome.tabs.sendMessage(tabId, message, (res) => {
      const err = chrome.runtime.lastError;
      resolve(err ? { ok: false, error: err.message } : res);
    }),
  );

// 아래 안내 문구: type = "ok" | "err" | ""
function showMsg(text, type = "") {
  msg.className = type;
  msg.textContent = text;
}

// 로그인 상태에 맞춰 화면 바꾸기
async function refreshUI() {
  const a = await send({ type: MSG.GET_AUTH });
  const loggedIn = !!(a && a.email);
  viewMain.hidden = !loggedIn; // 추출은 로그인해야 가능 (저장하려면 로그인 필요)
  viewLogin.hidden = loggedIn;
  if (loggedIn) statusEl.textContent = `로그인됨: ${a.email}`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault(); // 새로고침 막기
  showMsg("로그인 중…");
  submitBtn.disabled = true;
  const r = await send({
    type: MSG.LOGIN,
    email: emailEl.value.trim(),
    password: passwordEl.value,
  });
  submitBtn.disabled = false;
  if (r && r.ok) {
    passwordEl.value = ""; // 비번은 화면에 남기지 않음
    showMsg("로그인됐어요!", "ok");
    refreshUI();
  } else {
    showMsg(r?.error || "로그인 실패", "err");
  }
});

// 구글 로그인 (12/6): 창이 뜨면 팝업이 닫혀서 답을 못 받을 수 있음 → 다시 열면 로그인돼 있음
const googleBtn = document.getElementById("google");
googleBtn.addEventListener("click", async () => {
  showMsg("구글 로그인 창을 여는 중…");
  googleBtn.disabled = true;
  const r = await send({ type: MSG.LOGIN_GOOGLE });
  googleBtn.disabled = false;
  if (r?.ok) {
    showMsg("로그인됐어요!", "ok");
    refreshUI();
  } else if (r) showMsg(r.error || "로그인 실패", "err");
});

logoutBtn.addEventListener("click", async () => {
  await send({ type: MSG.LOGOUT });
  showMsg("");
  refreshUI();
});

refreshUI();
send({ type: MSG.WAKE_SERVER }); // 12/7: 팝업을 열면 잠든 서버를 미리 깨움 (문장 추출 → 저장할 때쯤엔 깨어 있게)

// 문장 추출: 지금 탭의 content(main.js)에 보냄
extractBtn.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); // 지금 탭
  if (!tab?.id) return;
  // 유튜브 영상 탭이 아니면 보내지 않음 (url은 host_permissions에 있는 유튜브 탭만 보임 → 다른 사이트는 undefined)
  if (!tab.url?.includes("youtube.com/watch")) {
    return showMsg(
      "유튜브 영상 탭이 아니에요. 영상을 연 뒤 다시 눌러 주세요",
      "err",
    );
  }
  const res = await sendToTab(tab.id, { type: MSG.EXTRACT_TRANSCRIPT });
  // 유튜브 영상인데 에러 = content 없음 (확장 새로고침 후 탭 그대로)
  if (!res?.ok) {
    console.warn("[SceneCard] 추출 메시지 실패:", res?.error); // 팝업 우클릭 → 검사
    return showMsg("유튜브 탭을 새로고침(F5)한 뒤 다시 눌러 주세요", "err");
  }
  window.close(); // 성공 → 팝업 닫기
});
