// pages/AuthCallbackPage/AuthCallbackPage.tsx — /auth/callback. 구글 · 네이버 로그인 뒤 Supabase가 돌려보내는 곳
// 주소의 ?code=를 세션으로 바꾸고 next(가려던 주소)로 보냄. 처음 가입이면 RequireAuth가 /welcome으로 다시 보냄
// lib/supabase.ts에서 이 주소만 detectSessionInUrl: false → 여기서 직접 한 번만 바꿈 (StrictMode로 두 번 돌아도 한 번)
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AuthCard } from "../../components/AuthCard";
import { Loading } from "../../components/Loading";
import { finishOAuth } from "../../features/auth/api";

export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const started = useRef(false); // 개발 모드에서 effect가 두 번 돌아도 code는 한 번만 씀 (두 번째는 실패함)

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get("code");
    const next = params.get("next") || "/";
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/"; // 다른 사이트로 튕기지 않게 우리 주소만
    if (!code) {
      setError(params.get("error_description") ?? "로그인 정보가 없어요");
      return;
    }
    finishOAuth(code)
      .then(() => navigate(safeNext, { replace: true }))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "로그인하지 못했어요"));
  }, [params, navigate]);

  if (!error) return <Loading label="로그인하는 중…" />;
  return (
    <AuthCard title="로그인하지 못했어요">
      <p style={{ color: "var(--text-2)", fontSize: 14 }}>{error}</p>
      <Link to="/login">로그인 화면으로</Link>
    </AuthCard>
  );
}
