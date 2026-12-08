// pages/LibraryPage/LibraryGuest.tsx — 로그아웃 상태로 /library에 왔을 때 (12/6)
// router가 RequireAuth guest로 넘김. 저장소와 같은 틀(왼쪽 목록 · 오른쪽 본문)에 내용은 비우고 로그인 안내만
// 저장소 CSS(.layout · .side · .main)를 그대로 써서 로그인 전후 모양이 같음
import { Link } from "react-router";
import styles from "./LibraryPage.module.css";

export function LibraryGuest() {
  return (
    <div className={styles.layout}>
      <aside className={styles.side} aria-label="내 덱 목록">
        <div className={styles.sideHead}>
          <h1 className={styles.sideTitle}>내 저장소</h1>
        </div>
        {/* 덱 목록 자리: 로그인 전이라 비어 있음 */}
      </aside>
      <section className={styles.main}>
        <div className={styles.guest}>
          <p className={styles.guestTitle}>로그인하면 내 저장소를 볼 수 있어요</p>
          <p>확장에서 저장한 장면 카드와 덱이 여기 모여요</p>
          {/* from: 로그인이 끝나면 다시 저장소로 돌아오게 (LoginForm이 state.from을 읽음) */}
          <Link to="/login" state={{ from: "/library" }} className={styles.guestLogin}>
            {/* 로그인하기 ← 12/8 주석: 짧게 (Nav와 같은 이름) */}
            로그인
          </Link>
        </div>
      </section>
    </div>
  );
}
