// lib/supabase.ts — 로그인 · 토큰 전용 Supabase 클라이언트
// 데이터 읽기 · 쓰기는 여기서 안 함 → 서버(apiClient)로
import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";

export const supabase = createClient(env.supabaseUrl, env.supabaseKey, {
  auth: {
    persistSession: true, // 새로고침해도 로그인 유지
    autoRefreshToken: true, // access 토큰 만료 전에 새로 받음
    detectSessionInUrl: window.location.pathname !== "/auth/callback", // 콜백 페이지는 직접 처리
    flowType: "pkce", // 소셜 로그인(구글 · 네이버)용
  },
});
// /auth/callback은 pages/AuthCallbackPage가 code를 세션으로 바꿈 (12/6)
