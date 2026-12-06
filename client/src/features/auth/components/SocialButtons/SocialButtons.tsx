// features/auth/components/SocialButtons/SocialButtons.tsx — 로그인 · 가입 폼 아래 "구글로 계속 · 네이버로 계속"
// 켜진 공급자만 보여 줌. 하나도 없으면(또는 서버 확인 실패) 아무것도 안 그림
import { useState } from "react";
import { signInWithProvider, type SocialProvider } from "../../api";
import { useAuthProviders } from "../../hooks/useAuthProviders";
import formStyles from "../AuthForm.module.css";
import styles from "./SocialButtons.module.css";

export function SocialButtons({ next = "/" }: { next?: string }) {
  const { data } = useAuthProviders();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState("");
  const [logoFailed, setLogoFailed] = useState(false); // 로고 파일이 없으면 글자 G로
  const google = data?.google.enabled;
  const naver = data?.naver.enabled;
  if (!google && !naver) return null;

  const go = async (provider: SocialProvider) => {
    setError("");
    setPending(provider);
    try {
      await signInWithProvider(provider, next); // 성공하면 페이지를 떠남
    } catch (e) {
      setError(e instanceof Error ? e.message : "로그인 화면을 열지 못했어요");
      setPending(null);
    }
  };

  return (
    <div className={styles.wrap}>
      {google && (
        <button type="button" className={`${styles.btn} ${styles.google}`} disabled={!!pending} onClick={() => void go("google")}>
          {/* 구글 공식 G 로고 (Sign in with Google 브랜딩 가이드에서 받은 파일 → client/public/google-g.svg). 파일이 없으면 글자 G */}
          {logoFailed ? (
            <span className={styles.mark} aria-hidden="true">G</span>
          ) : (
            <img className={styles.logo} src="/google-g.svg" alt="" width={18} height={18} onError={() => setLogoFailed(true)} />
          )}
          {pending === "google" ? "구글로 이동 중…" : "구글로 계속하기"}
        </button>
      )}
      {naver && (
        <button type="button" className={`${styles.btn} ${styles.naver}`} disabled={!!pending} onClick={() => void go("custom:naver")}>
          <span className={styles.mark} aria-hidden="true">N</span>
          {pending === "custom:naver" ? "네이버로 이동 중…" : "네이버로 계속하기"}
        </button>
      )}
      {error && <p className={formStyles.error}>{error}</p>}
    </div>
  );
}
