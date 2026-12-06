// 우리 서버에 요청 보내기: 토큰 붙이기, 만료 시 갱신, 응답 모양 정리
// index.js가 callServer 호출 → ROUTES에서 주소 찾기 → apiFetch로 요청
import "../messages.js"; 
import { API_BASE } from "../config.js";
import { getAuth, refresh } from "./auth.js";

// 메시지 type → 서버 주소, 메서드, body
export const ROUTES = {
  [MSG.LIST_DECKS]: () => ({ path: "/api/decks", method: "GET" }),
  [MSG.TRANSLATE]: (msg) => ({ path: "/api/translate", method: "POST", body: msg.payload }), // payload = { text }
  [MSG.CREATE_DECK]: (msg) => ({ path: "/api/decks", method: "POST", body: msg.payload }), // payload = { title, category? }
  [MSG.ADD_CARD]: (msg) => ({ path: "/api/cards", method: "POST", body: msg.payload }),
  [MSG.UPDATE_CARD]: (msg) => ({ path: `/api/cards/${msg.id}`, method: "PATCH", body: msg.payload }),
  [MSG.DELETE_CARD]: (msg) => ({ path: `/api/cards/${msg.id}`, method: "DELETE" }),
};

// 요청마다 storage에서 최신 토큰을 꺼내 붙임, 40초 안에 답 없으면 끊음
// 12/7: 10초 → 40초. Render 무료 서버는 잠들었다 깨는 데 30초+ 걸려서, 10초면 첫 요청이 늘 실패했음 (스토어 심사에서 "작동 안 함" 위험)
//   기다리는 동안의 안내("서버를 깨우는 중")는 사이드바가 10초 뒤에 띄움
const TIMEOUT_MS = 40_000;

// 잠든 서버 미리 깨우기 (12/7): 팝업 · 사이드바가 열릴 때 /health를 한 번 보내 둠
// 로그인 필요 없음 · 응답은 기다리지 않음 → 사용자가 문장을 고르는 동안 서버가 깨어남
export function wakeServer() {
  fetch(`${API_BASE}/health`).catch(() => {}); // 실패해도 무시 (진짜 요청에서 다시 안내)
}

// 서버에서 응답 res 받아옴
async function apiFetch(path, method, body, retry = true) {
  const auth = await getAuth();
  if (!auth) return null; // 로그인 안 함 → 요청 자체를 안 보냄
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.accessToken}` },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS), // 40초 넘으면 TimeoutError → catch
    // 카드 중복: 저장은 됐는데 응답이 늦어 다시 누르면 2장 생길 수 있음 → 가능성 낮아 보류 (requestId 방안은 탭 맨 아래)
  });
  
// 401(토큰 만료) → 갱신 후 한 번만 재시도
  if (res.status === 401 && retry && (await refresh())) return apiFetch(path, method, body, false);
  return res;
}

// 서버 응답 { success, data | message } → content용 { ok, data | error }로 변환
// res 구조: res.status = HTTP 상태 코드(200, 401…) / body = res.json() → { success, data } 또는 { success: false, message }
export async function callServer(msg) {
  const route = ROUTES[msg?.type];
  if (!route) return { ok: false, error: `모르는 메시지: ${msg?.type}` };
  const { path, method, body } = route(msg);
  try {
    const res = await apiFetch(path, method, body);
    if (!res || res.status === 401) return { ok: false, error: "login_required", status: 401 };
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: json.message || `서버 응답 ${res.status}`, status: res.status };
    return { ok: true, data: json.data ?? null }; // 삭제처럼 data가 없는 응답은 null
  } catch (err) {
    // 시간 초과 = 서버가 켜져 있지만 너무 느리거나 멈춤
    if (err.name === "TimeoutError") return { ok: false, error: "서버 응답이 너무 늦어요 (40초 초과). 잠시 뒤 다시 시도해 주세요" };
    // 서버 꺼짐 또는 주소 틀림
    return { ok: false, error: `서버에 연결할 수 없어요 (${err.message})` };
  }
}
