// background/index.js — service worker 시작점 (manifest의 background.service_worker)

// 하는 일: 메시지를 받아서 로그인 일(auth.js)과 서버 일(api.js)로 나눠 보냄 = 라우터 역할

import "../messages.js";
import * as auth from "./auth.js";
import * as api from "./api.js";

// 이 위에 await 가 있으면 리스너가 놓치기 때문에 달면 안됨
// 다른 파일에서 sendMessage({type : MSG.LOGIN , , }) 를 요청하면 이 리스너가 받음 
// 크롬에서 msg = 위에서 보낸 객체, sender = 누가 보냈나, sendResponse = 답장 함수 를 매개변수로 리스너 호출

// 로그인 (auth.js)로 요청을 보내고 받는 라우터 
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  switch (msg?.type) {
    case MSG.LOGIN:
      // popup.js 의 요청을 받아 popup.js로 응답 보냄
      auth.login(msg.email, msg.password).then(sendResponse);
      return true;
    case MSG.LOGIN_GOOGLE:
      // 로그인 창이 뜨면 팝업은 닫히지만, background는 계속 돌아서 토큰을 저장함 (다시 열면 로그인돼 있음)
      auth.loginWithGoogle().then(sendResponse);
      return true;
    case MSG.LOGOUT:
      // popup.js 의 요청을 받아 popup.js로 응답 보냄
      auth.clearAuth().then(() => sendResponse({ ok: true }));
      return true;
    case MSG.GET_AUTH:
      // popup.js 의 요청을 받아 popup.js로 응답 보냄
      auth.getAuth().then((a) => sendResponse({ ok: true, email: a?.email || null }));
      return true;
    case MSG.WAKE_SERVER: // 잠든 서버 미리 깨우기 (12/7). 답은 바로 보냄 (깨는 걸 기다리지 않음)
      api.wakeServer();
      sendResponse({ ok: true });
      return false;
    case MSG.OPEN_LOGIN: // 로그인이 필요할 때 팝업 열기
      chrome.action
        .openPopup()
        // sidebar.js 의 요청을 받아 sidebar.js로 응답 보냄 (성공 · 실패 둘 다)
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: err.message }));
      return true;

// 서버(api.js) 로 요청을 보내고 받는 라우터
default:
      // 나머지(LIST_DECKS, ADD_CARD …)는 전부 서버 요청
      // sidebar.js 의 요청을 받아 sidebar.js로 응답 보냄
      api.callServer(msg).then(sendResponse);
      return true;
      // return true 를 해야 sendMessage 를 보낸 쪽에서 response 를 계속 기다렸다가 sendResponse 로 응답받음
  }
});
