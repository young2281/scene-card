// features/cards/components/CardRow/CardRow.tsx — 카드 한 줄 (썸네일 · 문장 · 해석 · 메모). 저장소 · 내 덱 · 공유 덱에서 같이 씀
// 체크 · 재생 플레이어 · 버튼은 쓰는 페이지가 lead · media · action 자리에 넣음 (화면마다 다르니까)
import type { ReactNode } from "react";
import type { Card } from "../../types";
import { formatClock } from "../../../../lib/time";
import { youtubeThumb } from "../../../../lib/youtube"; // 12/16: 썸네일 주소를 한 곳에서 (i.ytimg.com)
import { HighlightedText } from "../../../../components/HighlightedText";
import styles from "./CardRow.module.css";

type Props = {
  card: Pick<Card, "videoId" | "original" | "translation" | "memo" | "startSeconds" | "phrases">; // 공유 덱 카드도 들어오게 필요한 칸만 (phrases는 내 카드에만)
  lead?: ReactNode; // 맨 앞에 넣을 것 (고르기 모드 체크 표시)
  media?: ReactNode; // 썸네일 자리에 넣을 것 (재생 중인 플레이어)
  extra?: ReactNode; // 해석 아래 덧붙일 줄 (복습 날짜 · 속한 덱)
  action?: ReactNode; // 오른쪽 끝 버튼들
  hideThumbNarrow?: boolean; // 12/8: 좁을 때 썸네일 숨김 (재생 ▶가 오른쪽에 따로 있는 저장소만. 덱 화면은 썸네일 위에 ▶가 있어서 안 씀)
};

export function CardRow({ card, lead, media, extra, action, hideThumbNarrow = false }: Props) {
  return (
    <div className={styles.row}>
      {lead}
      <div
        className={hideThumbNarrow ? `${styles.thumb} ${styles.thumbHideNarrow}` : styles.thumb}
        style={{ backgroundImage: `url(${youtubeThumb(card.videoId)})` }} // 유튜브 썸네일 (12/16: 이전 img.youtube.com 직접 작성)
      >
        {media}
        <span className={styles.time}>{formatClock(card.startSeconds)}</span>
      </div>
      <div className={styles.text}>
        <span className={styles.en}>
          <HighlightedText text={card.original} phrases={card.phrases} /> {/* 12/7: 형광펜 칠한 표현 */}
        </span>
        {card.translation && <span className={styles.ko}>{card.translation}</span>}
        {card.memo && <span className={styles.memo}>메모 · {card.memo}</span>}
        {extra}
      </div>
      {/* {action} ← 12/8 주석: 버튼을 묶는 칸이 없어서 좁은 화면에서 아래 줄로 내릴 수 없었음 → .action으로 감쌈 */}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
