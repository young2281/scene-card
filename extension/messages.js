// messages는 popup background content 간의 메시지의 종류을 정리한것
// MSG 객체 안에 속성 : 속성 값  
globalThis.MSG = Object.freeze({
  // popup → content
  EXTRACT_TRANSCRIPT: "EXTRACT_TRANSCRIPT", // 팝업의 '📝 문장 추출' 버튼 → "자막 추출 시작"

  // popup → background (확장 로그인)
  LOGIN: "LOGIN", // { email, password } → Supabase 로그인 후 토큰 저장
  LOGOUT: "LOGOUT", // 저장된 토큰 지우기
  GET_AUTH: "GET_AUTH", // 지금 로그인한 이메일 (없으면 null)
  LOGIN_GOOGLE: "LOGIN_GOOGLE", // 구글 로그인 창(chrome.identity) → Supabase 토큰 저장 (12/6)

  // content → background
  OPEN_LOGIN: "OPEN_LOGIN", // 로그인 필요할 때 툴바 팝업(로그인 창) 열기 시도
  WAKE_SERVER: "WAKE_SERVER", // 팝업 · 사이드바가 열릴 때 잠든 서버 미리 깨우기 (답 안 기다림, 12/7)
  LIST_DECKS: "LIST_DECKS", // GET /api/decks → 저장할 덱 고르기 목록
  CREATE_DECK: "CREATE_DECK", // POST /api/decks → 사이드바에서 새 덱 만들기 
  TRANSLATE: "TRANSLATE", // POST /api/translate → 자막 한 줄 해석 
  ADD_CARD: "ADD_CARD", // POST /api/cards → 카드 저장 (덱 포함 가능)
  UPDATE_CARD: "UPDATE_CARD", // PATCH /api/cards/:id (아직 content에서 안 씀)
  DELETE_CARD: "DELETE_CARD", // DELETE /api/cards/:id (아직 content에서 안 씀)
});
