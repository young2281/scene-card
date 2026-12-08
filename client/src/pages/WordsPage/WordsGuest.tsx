// pages/WordsPage/WordsGuest.tsx — 로그아웃 상태로 /words에 왔을 때 (12/7)
// router가 RequireAuth guest로 넘김. 단어장과 같은 틀(제목 · 안내)에 목록 자리는 비우고 로그인 버튼만
// 단어장 CSS(.page · .emptyBox …)를 그대로 써서 로그인 전후 모양이 같음 (LibraryGuest와 같은 방식)
import { Link } from "react-router";
import styles from "./WordsPage.module.css";

export function WordsGuest() {
  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>단어장</h1>
      </div>
      <p className={styles.sub}>익스텐션에서 🖍로 칠한 표현이 모여요 · 뜻은 그 문장 속 뜻이에요</p>
      <div className={styles.emptyBox}>
        <p className={styles.guestTitle}>로그인하면 내 단어장을 볼 수 있어요</p>
        {/* from: 로그인이 끝나면 다시 단어장으로 돌아오게 (LoginForm이 state.from을 읽음) */}
        <Link to="/login" state={{ from: "/words" }} className={styles.loginBtn}>
          {/* 로그인하기 ← 12/8 주석: 짧게 (Nav와 같은 이름) */}
          로그인
        </Link>
      </div>
    </div>
  );
}
