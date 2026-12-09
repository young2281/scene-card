// components/AuthCard/AuthCard.tsx — Nav 없는 화면(로그인 · 가입 · 비밀번호 · 처음 설정)의 가운데 카드 틀
// 로고(누르면 홈) + 제목 + 안에 들어갈 폼. 데이터를 모름 → 공용
import type { ReactNode } from "react";
import { Link } from "react-router";
import styles from "./AuthCard.module.css";

type Props = {
  title: string;
  wide?: boolean; // 칸이 많은 폼(처음 설정)은 조금 넓게
  guide?: boolean; // 12/10: 익스텐션 안내(단계 탭 · 그림)처럼 아주 넓은 내용
  children: ReactNode;
};

export function AuthCard({ title, wide = false, guide = false, children }: Props) {
  return (
    <div className={styles.page}>
      <div className={[styles.card, wide && styles.wide, guide && styles.guide].filter(Boolean).join(" ")}>
      {/* ← 12/10 이전: className={wide ? `${styles.card} ${styles.wide}` : styles.card} */}
        <Link to="/" className={styles.brand}>
          Scene<span className={styles.accent}>Card</span>
        </Link>
        {/* Nav가 없어서 로고로 홈에 돌아감 */}
        <h1 className={styles.title}>{title}</h1>
        {children}
      </div>
    </div>
  );
}
