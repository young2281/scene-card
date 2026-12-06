// ForgotPasswordForm — 이메일을 받아 비밀번호 재설정 메일을 보냄
// 흐름: 제출 → sendPasswordReset() → 성공: "메일함 확인" 안내 / 실패: 에러 문구
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { sendPasswordReset } from "../../api";
import styles from "../AuthForm.module.css";

export function ForgotPasswordForm() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState(""); // 메일 보낸 주소. 값이 있으면 안내 화면을 보여 줌

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setPending(true);
    setError("");
    try {
      await sendPasswordReset(email);
      setSentTo(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "메일을 보내지 못했어요");
    } finally {
      setPending(false);
    }
  }

  if (sentTo)
    return (
      <p className={styles.notice}>
        {sentTo}로 재설정 메일을 보냈어요. 메일의 링크를 누르면 새 비밀번호를 정할 수 있어요. (이 브라우저에서 열어 주세요)
        <br />
        <Link to="/login">로그인으로 돌아가기</Link>
      </p>
    );

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <p className={styles.notice}>가입한 이메일을 넣으면 비밀번호를 다시 정하는 링크를 보내 드려요.</p>
      <label className={styles.field}>
        <span className={styles.label}>이메일</span>
        <input className={styles.input} name="email" type="email" autoComplete="email" required />
      </label>
      {error && <p className={styles.error}>{error}</p>}
      <button className={styles.submit} disabled={pending}>{pending ? "보내는 중…" : "재설정 메일 보내기"}</button>
      <Link className={styles.secondary} to="/login">로그인으로 돌아가기</Link>
    </form>
  );
}
