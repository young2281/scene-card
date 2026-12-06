// LoginForm — 이메일 · 비번 폼. 성공하면 가려던 주소(없으면 "/")로
// 흐름: 제출 → signIn() → 성공: onAuthStateChange가 session을 채움 → navigate / 실패: 에러 문구
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { signIn } from "../../api";
import { SocialButtons } from "../SocialButtons/SocialButtons";
import styles from "../AuthForm.module.css";

export function LoginForm() {
  const navigate = useNavigate(); // 라우터의 페이지 이동 함수 
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget); // 입력칸마다 state를 안 만들고 제출 때 한 번에 읽음
    setPending(true);
    try {
      await signIn(String(form.get("email")), String(form.get("password")));
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인 실패");
    } finally {
      setPending(false);
    }
  }
  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <label className={styles.field}>
        <span className={styles.label}>이메일</span>
        <input className={styles.input} name="email" type="email" autoComplete="email" required />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>비밀번호</span>
        <input className={styles.input} name="password" type="password" autoComplete="current-password" required />
      </label>
      <Link className={styles.forgot} to="/forgot-password">비밀번호를 잊었어요</Link>
      {error && <p className={styles.error}>{error}</p>}
      <button className={styles.submit} disabled={pending}>{pending ? "로그인 중…" : "로그인"}</button> {/* 보내는 중엔 두 번 못 누르게 */}
      <SocialButtons next={from} />
      {/* 회원가입은 버튼 대신 글자 링크 한 줄 (주 버튼은 로그인 하나만) */}
      <p className={styles.switch}>
        아직 계정이 없나요? <Link to="/signup">회원가입</Link>
      </p>
    </form>
  );
}
