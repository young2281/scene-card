// components/DeckHero/DeckHero.tsx — 덱 화면 위쪽: 겹친 표지 + 제목 · 정보 + 버튼 줄. 데이터를 모름 → 공용
// 덱 종류마다 다른 곳(정보 줄 · 버튼)은 meta · actions 자리로 받음
import type { ReactNode } from "react";
import { coverBackground } from "../../lib/cover";
import styles from "./DeckHero.module.css";

type Props = {
  coverUrl: string | null; // 올린 표지
  coverVideoId: string | null; // 표지가 없을 때 첫 카드 영상 썸네일
  kicker?: string; // 제목 위 작은 글씨 (없으면 안 보임)
  title: string;
  meta: ReactNode; // 만든 사람 · 카드 수 · 저장 수 …
  description?: string;
  actions?: ReactNode; // 저장 · 학습 버튼들
  footnote?: string; // 버튼 아래 작은 안내
};

export function DeckHero({ coverUrl, coverVideoId, kicker, title, meta, description, actions, footnote }: Props) {
  return (
    <section className={styles.hero}>
      <div className={styles.cover} aria-hidden="true">
        <div className={`${styles.layer} ${styles.back}`} />
        <div className={`${styles.layer} ${styles.mid}`} />
        <div className={`${styles.layer} ${styles.front}`} style={{ background: coverBackground(coverUrl, coverVideoId) }} />
      </div>

      <div className={styles.info}>
        {kicker && <span className={styles.kicker}>{kicker}</span>}
        <h1 className={styles.title}>{title}</h1>
        <div className={styles.meta}>{meta}</div>
        {description && <p className={styles.desc}>{description}</p>}
        {actions && <div className={styles.actions}>{actions}</div>}
        {footnote && <p className={styles.footnote}>{footnote}</p>}
      </div>
    </section>
  );
}
