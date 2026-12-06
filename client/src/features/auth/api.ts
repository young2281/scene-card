// api.ts — Supabase Auth 호출만 모음 (우리 서버 X)
// 성공하면 onAuthStateChange가 알아서 session을 바꿔서, 여기서 상태를 따로 안 만짐
import type { AuthError } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

// Supabase 에러 code → 화면에 보일 한국어 문구 (영어 message 대신 code로 찾음: 문구가 바뀌어도 안 깨짐)
const AUTH_ERROR_KO: Record<string, string> = {
  invalid_credentials: "이메일이나 비밀번호가 맞지 않아요",
  email_not_confirmed: "메일 인증을 먼저 해 주세요",
  user_already_exists: "이미 가입된 이메일이에요",
  weak_password: "비밀번호가 너무 약해요 (6자 이상)",
  email_address_invalid: "이메일 형식이 맞지 않아요",
  over_request_rate_limit: "요청이 너무 많아요. 잠시 후 다시 해 주세요",
  over_email_send_rate_limit: "메일을 너무 자주 보냈어요. 잠시 후 다시 해 주세요",
  same_password: "지금 쓰는 비밀번호와 달라야 해요",
};
// 표에 없는 에러는 공통 문구로
const toKorean = (error: AuthError) =>
  new Error(AUTH_ERROR_KO[error.code ?? ""] ?? "문제가 생겼어요. 잠시 후 다시 해 주세요");

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw toKorean(error); // 실패하면 한국어 문구로 바꿔서 던짐 → LoginForm이 그대로 보여 줌
}
export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw toKorean(error);
  return { needsEmailConfirm: !data.session }; // 메일 인증이 켜져 있으면 session이 비어 옴 → 화면에서 "메일함 확인" 안내, 아니면 바로 홈으로
}
export const signOut = () => supabase.auth.signOut();

// 소셜 로그인: 구글 · 네이버(Supabase 커스텀 OIDC 공급자 "custom:naver")
// 흐름: 이 함수 → 구글/네이버 로그인 화면 → Supabase → /auth/callback?code=…&next=… → AuthCallbackPage가 세션으로 바꿈
export type SocialProvider = "google" | "custom:naver";
export async function signInWithProvider(provider: SocialProvider, next = "/") {
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`; // 돌아올 주소 (Supabase Redirect URLs에 등록돼 있어야 함)
  const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
  if (error) throw toKorean(error); // 성공하면 페이지가 로그인 화면으로 넘어가서 여기로 안 돌아옴
}

// /auth/callback에서 주소의 code를 세션으로 바꿈 (pkce)
export async function finishOAuth(code: string) {
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw toKorean(error);
}
// Welcome에서 확인을 누르면 부름. 로그인 정보(user_metadata)에 onboarded: true 저장 → RequireAuth가 이 값을 봄
export async function markOnboarded() {
  const { error } = await supabase.auth.updateUser({ data: { onboarded: true } });
  if (error) throw toKorean(error);
}
// 비밀번호 찾기: 재설정 메일을 보냄. 메일 링크를 누르면 /reset-password로 돌아옴 (로그인된 상태로)
export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`, // Supabase 대시보드 Redirect URLs에 등록돼 있어야 함
  });
  if (error) throw toKorean(error);
}
// 새 비밀번호 저장 (재설정 링크로 들어와 로그인된 상태에서 부름)
export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw toKorean(error);
}
