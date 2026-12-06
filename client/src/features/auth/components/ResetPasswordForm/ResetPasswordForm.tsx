// ResetPasswordForm — 재설정 메일 링크로 들어온 뒤 새 비밀번호를 정함
// 링크를 누르면 Supabase가 주소의 code로 로그인시켜 줌 → 로그인된 상태에서 updatePassword()
// 로그인이 안 돼 있으면 (링크 만료 · 다른 브라우저에서 열기) 다시 요청하라고 안내함
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { updatePassword } from "../../api";
import { useAuth } from "../../useAuth";
import { Loading } from "../../../../components/Loading";
import styles from "../AuthForm.module.css";

export function ResetPasswordForm() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("passwordConfirm"))) return setError("비밀번호가 서로 달라요");
    setPending(true);
    setError("");
    try {
      await updatePassword(password);
      navigate("/", { replace: true }); // 이미 로그인된 상태라 바로 홈으로
    } catch (err) {
      setError(err instanceof Error ? err.message : "비밀번호를 바꾸지 못했어요");
    } finally {
      setPending(false);
    }
  }

  if (loading) return <Loading />; // 링크의 code로 로그인하는 중
  if (!session)
    return (
      <p className={styles.notice}>
        링크가 만료됐거나 다른 브라우저에서 열었어요. <Link to="/forgot-password">재설정 메일을 다시 받아</Link> 주세요.
      </p>
    );

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <label className={styles.field}>
        <span className={styles.label}>새 비밀번호 (6자 이상)</span>
        <input className={styles.input} name="password" type="password" autoComplete="new-password" required minLength={6} />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>새 비밀번호 확인</span>
        <input className={styles.input} name="passwordConfirm" type="password" autoComplete="new-password" required />
      </label>
      {error && <p className={styles.error}>{error}</p>}
      <button className={styles.submit} disabled={pending}>{pending ? "저장하는 중…" : "비밀번호 바꾸기"}</button>
    </form>
  );
}
