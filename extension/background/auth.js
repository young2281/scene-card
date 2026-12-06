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

// 구글 로그인 (12/6)
// 크롬이 띄운 작은 창에서 Supabase 구글 로그인 → 끝나면 https://<익스텐션ID>.chromiumapp.org/#access_token=… 로 돌아옴
// 이 주소는 크롬이 이 익스텐션에만 넘겨줌 (다른 사이트로 안 감) → 거기서 토큰 2개를 꺼내 이메일 로그인과 똑같이 저장
// ⚠️ Supabase → Authentication → URL Configuration → Redirect URLs에 chrome.identity.getRedirectURL() 값이 있어야 함
//    (없으면 Supabase가 Site URL(웹)로 보내 버려서 창이 안 닫힘)
export async function loginWithGoogle() {
  const redirectTo = chrome.identity.getRedirectURL(); // https://<익스텐션ID>.chromiumapp.org/
  const url = `${SUPABASE_URL}/auth/v1/authorize?${new URLSearchParams({ provider: "google", redirect_to: redirectTo })}`;
  let back;
  try {
    back = await chrome.identity.launchWebAuthFlow({ url, interactive: true }); // 창을 닫으면 에러
  } catch {
    return { ok: false, error: "구글 로그인을 취소했어요" };
  }
  const hash = new URLSearchParams(new URL(back).hash.slice(1)); // #access_token=…&refresh_token=…
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  if (!accessToken || !refreshToken)
    return { ok: false, error: hash.get("error_description") || "구글 로그인에 실패했어요" };

  // 토큰 주인 이메일 (팝업 "로그인됨: …" 표시용)
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${accessToken}` },
  });
  const user = await res.json().catch(() => ({}));
  const email = user.email || "구글 계정";
  await setAuth({ accessToken, refreshToken, email });
  return { ok: true, email };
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
