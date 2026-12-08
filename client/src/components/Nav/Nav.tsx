// components/Nav/Nav.tsx — 상단 메뉴 (로고 · 홈 · 내 저장소 · 검색창 · 별 · 아바타). 데이터를 모름 → props로 받음
// 로그인 안 했으면 별 · 아바타 자리에 "로그인" 버튼 (12/8: 이전 "로그인하기")
// 12/7: 창 폭에 따라 정해진 3가지 배치 (Nav.module.css의 grid 영역) — 아이콘 · 글자는 그대로, 놓는 자리만 바뀜
//   넓음(1100px~): 한 줄 [로고 · 탭 · 검색창 · 프로필] / 중간(768~1099px): 1줄 [로고 · 탭 · 프로필] + 2줄 검색창
// (12/7 이전) 좁음(~767px): 1줄 [로고 · 🔍 · 프로필] + 2줄 탭 3개 고르게. 🔍를 누르면 1줄이 검색창 + ✕로 바뀜
// 12/7 B안 · A안: 검색은 홈 칩 줄로 옮김 · 좁음(~767px)은 한 줄 [로고 · 아이콘만 탭 · 프로필], 400px 이하면 별 숫자도 숨김
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import styles from "./Nav.module.css";

type Props = {
  loggedIn: boolean;
  stars?: number; // 모은 별 개수
  name?: string; // 아바타 사진이 없을 때 첫 글자를 보여 줌
  avatar?: string; // 프로필 사진 URL, 없으면 ''
  search?: ReactNode; // 검색창 자리 (AppLayout이 넣음)
  section?: "home" | "library"; // 주소와 상관없이 선택된 채로 둘 탭 (공유 덱 화면에서 들어온 메뉴 유지)
};

// 선택된 탭이면 노란 테두리, 아니면 유리 테두리
const tabClass = (on: boolean) => (on ? `${styles.link} ${styles.linkActive}` : `${styles.link} ${styles.frame}`);

export function Nav({ loggedIn, stars = 0, name = "", avatar = "", search, section }: Props) {
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false); // 좁은 화면에서 🔍로 검색창을 펼쳤는지 (넓은 화면에선 CSS가 무시)
  useEffect(() => setSearchOpen(false), [location.pathname]); // 다른 화면으로 가면 접음
  return (
    <header className={searchOpen ? `${styles.nav} ${styles.searchOpen}` : styles.nav}>
      {/* 12/8: 로고 두 벌 — 넓으면 "SceneCard", 420px 이하 폰이면 "S[C]" (CSS가 하나만 보여 줌) */}
      <Link to="/" className={styles.logo} aria-label="SceneCard 홈">
        <span className={styles.logoFull}>Scene</span>
        <span className={styles.logoShort}>S</span>
        <span className={styles.logoAccent}>
          <span className={styles.logoFull}>Card</span>
          <span className={styles.logoShort}>C</span>
        </span>
      </Link>

      <nav className={styles.main} aria-label="주요 메뉴">
        <NavLink to="/" end aria-label="홈" title="홈" className={({ isActive }) => tabClass(isActive || section === "home")}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 11l9-7 9 7" />
            <path d="M5 10v10h5v-6h4v6h5V10" />
          </svg>
          {/* 홈 ← 12/7: 굵어져도 폭이 안 변하게 span으로 (Nav.module.css .label) */}
          <span className={styles.label} data-text="홈">홈</span>
        </NavLink>
        <NavLink to="/library" aria-label="내 저장소" title="내 저장소" className={({ isActive }) => tabClass(isActive || section === "library" || location.pathname.startsWith("/decks"))}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 4v16M9 4v16" />
            <path d="M14 4.5l4.5 15" />
          </svg>
          {/* 내 저장소 ← 12/7 */}
          <span className={styles.label} data-text="내 저장소">내 저장소</span>
        </NavLink>
        {/* 12/7 단어장: 익스텐션에서 🖍로 칠한 표현 모음 */}
        <NavLink to="/words" aria-label="단어장" title="단어장" className={({ isActive }) => tabClass(isActive)}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
            <path d="M5 17a3 3 0 0 1 3-3h11" />
          </svg>
          {/* 단어장 ← 12/7 */}
          <span className={styles.label} data-text="단어장">단어장</span>
        </NavLink>
        {/* {search} ← 12/7: 탭 묶음 안에 있던 검색창을 아래 따로 빼서 폭마다 자리를 정함 */}
      </nav>

      {search && (
        <>
          <div className={styles.search}>{search}</div>
          {/* 좁은 화면 전용 버튼 (넓은 화면에선 CSS로 숨김) */}
          <button type="button" className={`${styles.iconBtn} ${styles.frame} ${styles.searchBtn}`} aria-label="검색 열기" onClick={() => setSearchOpen(true)}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
          </button>
          <button type="button" className={`${styles.iconBtn} ${styles.frame} ${styles.closeBtn}`} aria-label="검색 닫기" onClick={() => setSearchOpen(false)}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </>
      )}

      <div className={styles.right}>
        {loggedIn ? (
          // 별 개수 + 아바타를 한 덩어리 버튼으로: 누르면 프로필
          <NavLink
            to="/profile"
            aria-label={`내 프로필 · 모은 별 ${stars}개`}
            className={({ isActive }) =>
              isActive ? `${styles.profile} ${styles.frame} ${styles.profileActive}` : `${styles.profile} ${styles.frame}`
            }
          >
            <span className={styles.points}>
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2 6.4 20.2l1.1-6.3L2.9 9.5l6.3-.9z" />
              </svg>
              {stars}
            </span>
            {avatar ? (
              <img className={styles.avatar} src={avatar} alt="" />
            ) : (
              <span aria-hidden="true" className={styles.avatar}>{(name || "·").charAt(0).toUpperCase()}</span>
            )}
          </NavLink>
        ) : (
          <Link to="/login" className={styles.login}>
            {/* 로그인하기 ← 12/8 주석: 짧게 (모바일 상단 바 폭도 줄어듦) */}
            로그인
          </Link>
        )}
      </div>
    </header>
  );
}
