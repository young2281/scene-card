// features/decks/components/PublicDeckTile/PublicDeckTile.tsx — 공유 덱 카드 한 장 (표지 + 제목 + 만든 사람 · 카드 수 · 저장 수)
// 12/7: 표지 위 배지(카드 N · ✓ 저장함) · 대표 문장을 없앰 → 유튜브 썸네일을 가리거나 바꾸면 안 돼서. 카드 수 · 저장함은 아래 메타 줄로
// 홈 · 둘러보기가 같이 씀. 누르면 /browse/:deckId (돌아갈 곳을 state로 넘김)
import { Link } from "react-router";
import { coverImage } from "../../../../lib/cover"; // 12/16: coverBackground(CSS 배경) → coverImage(<img>)
import { categoryLabel } from "../../../../lib/categories";
import type { PublicDeckItem } from "../../types";
import styles from "./PublicDeckTile.module.css";
import { Avatar } from "../../../../components/Avatar";

type Props = {
  item: PublicDeckItem;
  saved?: boolean; // 이미 내 저장소에 저장한 덱이면 "저장함" 표시
  backTo?: string; // 덱 화면에서 "‹ 돌아가기"를 누르면 갈 곳
  backLabel?: string;
  priority?: boolean; // 12/16: 첫 화면에 보이는 앞쪽 덱이면 true → 표지를 다른 이미지보다 먼저 받음
};

export function PublicDeckTile({ item, saved = false, backTo, backLabel, priority = false }: Props) {
  const { deck } = item;
  const img = coverImage(deck.coverUrl, item.coverVideoId);
  return (
    <Link to={`/browse/${deck.id}`} state={backTo ? { backTo, backLabel } : undefined} className={styles.tile} aria-label={`${deck.title} 덱 열기`}>
      {/* <div className={styles.cover} style={{ background: coverBackground(deck.coverUrl, item.coverVideoId) }} /> ← 12/16 주석: CSS 배경은 받는 순서를 못 정해서 <img>로 */}
      <div className={styles.cover}>
        {img && (
          <img
            className={styles.coverImg}
            src={img}
            alt=""
            loading={priority ? "eager" : "lazy"} // 앞쪽: 바로 받기 · 나머지: 화면에 보일 때 받기
            fetchPriority={priority ? "high" : "auto"} // 앞쪽: 다른 이미지보다 먼저
          />
        )}
      </div>
      {/* 12/7 주석: 표지 위에 올리던 것들
      <span className={styles.badge}>카드 {deck.cardCount}</span>
      {saved && <span className={`${styles.badge} ${styles.saved}`}>✓ 저장함</span>}
      {item.sampleSentence && <span className={styles.quote}>“{item.sampleSentence}”</span>} */}
      <div className={styles.text}>
        {/* 12/7: 주제 칩 (항상 · 주제를 안 고른 덱은 안 보임) */}
        {/* {categoryLabel(deck.category) && <span className={styles.category}>{categoryLabel(deck.category)}</span>}
        <span className={styles.title}>{deck.title}</span> ← 12/8 주석: 주제 칩을 제목 위 → 제목 오른쪽으로 */}
        <span className={styles.titleRow}>
          <span className={styles.title}>{deck.title}</span>
          {categoryLabel(deck.category) && <span className={styles.category}>{categoryLabel(deck.category)}</span>}
        </span>
        <span className={styles.meta}>
          <Avatar name={item.owner?.name ?? ""} src={item.owner?.avatar} size={18} /> {/* 만든 사람 사진 (12/6) */}
          {item.owner?.name ?? "알 수 없음"} · 카드 {deck.cardCount} · 저장 {item.saves.toLocaleString("en-US")}
          {saved && <span className={styles.savedText}>· ✓ 저장함</span>}
        </span>
      </div>
    </Link>
  );
}

// 12/7: 덱 칸 빈 틀 (덱을 불러오는 동안 같은 크기로 자리를 잡아 둠 → 다 받으면 그 자리에 진짜 덱이 들어감)
// 홈의 인기 덱 · 내 덱 · 추천 덱이 같이 씀 (내 덱 칸도 같은 크기 · 모양)
export function DeckTileSkeleton() {
  return (
    <div className={styles.tile} aria-hidden="true">
      <div className={`${styles.cover} ${styles.skeleton}`} />
      <div className={styles.text}>
        <span className={`${styles.skeletonLine} ${styles.skeleton}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonShort} ${styles.skeleton}`} />
      </div>
    </div>
  );
}
