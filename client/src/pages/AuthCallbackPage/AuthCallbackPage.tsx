// pages/AuthCallbackPage/AuthCallbackPage.tsx — /auth/callback. 구글 · 네이버 로그인 뒤 Supabase가 돌려보내는 곳
// 주소의 ?code=를 세션으로 바꾸고 next(가려던 주소)로 보냄. 처음 가입이면 RequireAuth가 /welcome으로 다시 보냄
// lib/supabase.ts에서 이 주소만 detectSessionInUrl: false → 여기서 직접 한 번만 바꿈 (StrictMode로 두 번 돌아도 한 번)
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AuthCard } from "../../components/AuthCard";
import { Loading } from "../../components/Loading";
import { finishOAuth } from "../../features/auth/api";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const started = useRef(false);

  // props 나 state 로 계산할 수 있는건 Effect 에서 계산하지 말라고 함. 이유는 stale Error 로 한번 렌더링 -> 업데이트된 Error 로 재렌더링 -> 낭비
  const [params] = useSearchParams();
  const code = params.get("code");
  const next = params.get("next") || "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/"; // 계정 인증 받은 후 다시 내 서비스로

  const [error, setError] = useState("");
  const codeError = params.get("error_description") ?? "로그인 정보가 없어요";

  useEffect(() => {
    // 외부 로그인과 싱크 맞추기, 렌더링 마다 code 또는 navigate 값이 바뀌었을 때 실행
    if (started.current) return; // OAuth code 는 한번 쓰면 만료
    started.current = true; // Supabase 인증 서버와 교환 시작

    // 외부 시스템과의 싱크를 외부에 두면 안되는 이유 : 렌더 중에 사이드 이펙트(code 보내 Supabase 인증 서버에 로그인 세션 받아오기)
    if (!code) return;
    finishOAuth(code) // external system (Supabase 인증 서버) 에 코드 교환
      .then(() => navigate(safeNext, { replace: true }))
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "로그인하지 못했어요"),
      ); // 이거도 setState 인데 왜 lint 경고에 안 뜬 이유는 Effect 이후 OAuth 를 받은 이후에 state 업데이트 하는 정상 동작
  }, [code, navigate, safeNext]);

  const msg = code ? error : codeError;
  if (!msg) return <Loading label="로그인하는 중…" />;
  return (
    <AuthCard title="로그인하지 못했어요">
      <p style={{ color: "var(--text-2)", fontSize: 14 }}>{msg}</p>
      <Link to="/login">로그인 화면으로</Link>
    </AuthCard>
  );
}
