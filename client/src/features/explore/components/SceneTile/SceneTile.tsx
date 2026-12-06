// features/explore/components/SceneTile/SceneTile.tsx — 장면 칸 하나 (12/6)
// 썸네일(16:9, 카드 너비 꽉) · 영어 문장 2줄 · 덱 이름. 누르면 그 카드가 든 공개 덱으로
// 12/6 디자인: 덱 칸(두툼한 유리 틀)과 다르게 "얇은 종이 카드" — 여백 없이 영상이 끝까지, 얕은 그림자, 만든 사람은 안 보여 줌
// 재생 여부 · 소리 · 실패는 SceneGrid가 정해서 내려 줌 (한 번에 한 칸만 재생하려고)
// 오른쪽 아래 ＋/✓(action)는 페이지가 채움 → 이 기능이 cards · decks를 import 안 해도 됨
import type { ReactNode } from "react";
import { Link } from "react-router";
import { ThumbPlayer } from "../../../../components/ThumbPlayer";
import { youtubeLink, youtubeThumb } from "../../../../lib/youtube";
import type { SceneItem } from "../../types";
import styles from "./SceneTile.module.css";

type Props = {
  scene: SceneItem;
  playing: boolean;
  muted: boolean;
  failed?: string; // 재생 실패 사유 → "유튜브에서 보기"
  action?: ReactNode; // 오른쪽 아래 버튼 (＋ / ✓)
  linkState?: unknown; // 공개 덱 화면에 넘길 state (뒤로 가기 정보)
  onPlay: () => void; // ▶ 버튼 (폰 · 키보드)
  onStop: () => void;
  onToggleMute: () => void;
  onError: (message: string) => void;
};

export function SceneTile({ scene, playing, muted, failed, action, linkState, onPlay, onStop, onToggleMute, onError }: Props) {
  const to = `/browse/${scene.deckId}`;
  return (
    <article className={styles.tile}>
      <div className={styles.media}>
        {/* 썸네일 = 덱으로 가는 링크 (재생 중엔 플레이어가 위를 덮음) */}
        <Link to={to} state={linkState} className={styles.thumbLink} tabIndex={-1} aria-hidden="true">
          <img className={styles.thumb} src={youtubeThumb(scene.videoId)} alt="" loading="lazy" />
        </Link>
        {playing && (
          <ThumbPlayer
            videoId={scene.videoId}
            start={scene.startSeconds}
            end={scene.endSeconds}
            muted={muted}
            onEnd={onStop}
            onError={onError}
          />
        )}
        {playing ? (
          <button type="button" className={styles.sound} onClick={onToggleMute} aria-label={muted ? "소리 켜기" : "소리 끄기"} title={muted ? "소리 켜기" : "소리 끄기"}>
            {muted ? "🔇" : "🔈"}
          </button>
        ) : (
          !failed && (
            // 폰(hover 없음) · 키보드용 재생 버튼. 마우스는 올리기만 해도 재생
            <button type="button" className={styles.play} onClick={onPlay} aria-label={`장면 재생 · ${scene.original}`}>
              ▶
            </button>
          )
        )}
        {failed && (
          <a className={styles.failed} href={youtubeLink(scene.videoId, scene.startSeconds)} target="_blank" rel="noreferrer" title={failed}>
            유튜브에서 보기 ↗
          </a>
        )}
        {action && <div className={styles.action}>{action}</div>}
      </div>

      <Link to={to} state={linkState} className={styles.text} aria-label={`${scene.deckTitle} 덱 열기 · ${scene.original}`}>
        <span className={styles.sentence}>{scene.original}</span>
        <span className={styles.deckTitle}>{scene.deckTitle}</span>
      </Link>
    </article>
  );
}

// 회색 칸 (처음 불러오는 동안 · 다음 묶음 받는 동안 같은 크기로 자리 잡기)
export function SceneTileSkeleton() {
  return (
    <div className={styles.tile} aria-hidden="true">
      <div className={`${styles.media} ${styles.skeleton}`} />
      <div className={styles.text}>
        <span className={`${styles.skeletonLine} ${styles.skeleton}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonShort} ${styles.skeleton}`} />
      </div>
    </div>
  );
}
