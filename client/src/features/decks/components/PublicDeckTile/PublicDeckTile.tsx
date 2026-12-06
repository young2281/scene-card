// features/decks/components/PublicDeckTile/PublicDeckTile.tsx — 공유 덱 카드 한 장 (표지 + 대표 문장 + 제목 + 만든 사람 · 저장 수)
// 홈 · 둘러보기가 같이 씀. 누르면 /browse/:deckId (돌아갈 곳을 state로 넘김)
import { Link } from "react-router";
import { coverBackground } from "../../../../lib/cover";
import type { PublicDeckItem } from "../../types";
import styles from "./PublicDeckTile.module.css";
import { Avatar } from "../../../../components/Avatar";

type Props = {
  item: PublicDeckItem;
  saved?: boolean; // 이미 내 저장소에 저장한 덱이면 "저장함" 표시
  backTo?: string; // 덱 화면에서 "‹ 돌아가기"를 누르면 갈 곳
  backLabel?: string;
};

export function PublicDeckTile({ item, saved = false, backTo, backLabel }: Props) {
  const { deck } = item;
  return (
    <Link to={`/browse/${deck.id}`} state={backTo ? { backTo, backLabel } : undefined} className={styles.tile} aria-label={`${deck.title} 덱 열기`}>
      <div className={styles.cover} style={{ background: coverBackground(deck.coverUrl, item.coverVideoId) }}>
        <span className={styles.badge}>카드 {deck.cardCount}</span>
        {saved && <span className={`${styles.badge} ${styles.saved}`}>✓ 저장함</span>}
        {item.sampleSentence && <span className={styles.quote}>“{item.sampleSentence}”</span>}
      </div>
      <div className={styles.text}>
        <span className={styles.title}>{deck.title}</span>
        <span className={styles.meta}>
          <Avatar name={item.owner?.name ?? ""} src={item.owner?.avatar} size={18} /> {/* 만든 사람 사진 (12/6) */}
          {item.owner?.name ?? "알 수 없음"} · 저장 {item.saves.toLocaleString("en-US")}
        </span>
      </div>
    </Link>
  );
}
