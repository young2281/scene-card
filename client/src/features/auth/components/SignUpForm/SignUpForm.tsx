// SignUpForm — 이메일 · 비번 · 비번 확인 폼
// 흐름: 제출 → signUp() → 메일 인증 꺼짐: 바로 로그인됨 → /welcome(복습 설정) / 켜짐: "메일함 확인" 안내
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { signUp } from "../../api";
import { SocialButtons } from "../SocialButtons/SocialButtons";
import styles from "../AuthForm.module.css";

export function SignUpForm() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState(""); // 인증 메일 보낸 주소. 값이 있으면 안내 화면을 보여 줌

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    if (password !== String(form.get("passwordConfirm"))) return setError("비밀번호가 서로 달라요"); // 서버에 보내기 전에 확인
    setPending(true);
    setError("");
    try {
      const { needsEmailConfirm } = await signUp(email, password);
      if (needsEmailConfirm) setSentTo(email); // 메일 인증 켜짐 → 안내
      else navigate("/welcome", { replace: true }); // 바로 로그인됨 → 복습 설정
    } catch (err) {
      setError(err instanceof Error ? err.message : "가입 실패"); // api.ts에서 한국어로 바꾼 문구
    } finally {
      setPending(false);
    }
  }

  if (sentTo)
    return (
      <p className={styles.notice}>
        {sentTo}로 인증 메일을 보냈어요. 메일의 링크를 누른 뒤 <Link to="/login">로그인</Link>해 주세요.
      </p>
    );

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <label className={styles.field}>
        <span className={styles.label}>이메일</span>
        <input className={styles.input} name="email" type="email" autoComplete="email" required />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>비밀번호 (6자 이상)</span>
        <input className={styles.input} name="password" type="password" autoComplete="new-password" required minLength={6} />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>비밀번호 확인</span>
        <input className={styles.input} name="passwordConfirm" type="password" autoComplete="new-password" required />
      </label>
      {error && <p className={styles.error}>{error}</p>}
      <button className={styles.submit} disabled={pending}>{pending ? "가입하는 중…" : "가입하기"}</button>
      <SocialButtons />
      {/* 로그인은 버튼 대신 글자 링크 한 줄 */}
      <p className={styles.switch}>
        이미 계정이 있나요? <Link to="/login">로그인</Link>
      </p>
    </form>
  );
}
