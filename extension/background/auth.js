// 확장 로그인 상태 관리 (토큰 저장 · 갱신 · 로그아웃)
// popup에서 LOGIN 요청하여 background에서 전달, Supabase에서 토큰 2개 (access token, refresh token) 받아 storage 에 저장
// access token : 1시간 유효, 덱 카드 저장 등의 유저여야 하는 행동에서 서버에 누군인지 알림
// refresh token : access token 만료시 auth 서버에 다시 접근해서 다시 받아올 때 필요한 토큰

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../config.js";

export async function getAuth() {
  const { auth } = await chrome.storage.local.get("auth");
  return auth || null;
}
const setAuth = (auth) => chrome.storage.local.set({ auth });
export const clearAuth = () => chrome.storage.local.remove("auth");

// 로그인, 갱신 시 새로운 token 받아오기 위해 Supabase Auth에 요청 
async function supabaseToken(grant, payload) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method: "POST",
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({})); // 응답이 JSON이 아니어도 죽지 않게
  if (!res.ok)
    return { ok: false, error: json.error_description || json.msg || `로그인 실패 (${res.status})` };
  return { ok: true, data: json };
}

export async function login(email, password) {
  const r = await supabaseToken("password", { email, password });
  if (!r.ok) return r;
  const mail = r.data.user?.email || email;
  await setAuth({ accessToken: r.data.access_token, refreshToken: r.data.refresh_token, email: mail });
  return { ok: true, email: mail };
}

// access token 이 만료되었을 때 refresh token 으로 다시 가져옴
export async function refresh() {
  const auth = await getAuth();
  if (!auth?.refreshToken) return null;
  const r = await supabaseToken("refresh_token", { refresh_token: auth.refreshToken });
  if (!r.ok) {
    await clearAuth();
    return null; // 로그아웃 처리
  }
  const next = {
    accessToken: r.data.access_token,
    refreshToken: r.data.refresh_token, // refresh token도 매번 새로 바뀜 (예전 것은 못 씀)
    email: r.data.user?.email || auth.email,
  };
  await setAuth(next);
  return next;
}
