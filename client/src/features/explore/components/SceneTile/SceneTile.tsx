// features/explore/components/SceneTile/SceneTile.tsx — 장면 칸 하나 (12/6)
// 썸네일(16:9, 카드 너비 꽉) · 영어 문장 2줄 · 덱 이름. 누르면 그 카드가 든 공개 덱으로
// 12/6 디자인: 덱 칸(두툼한 유리 틀)과 다르게 "얇은 종이 카드" — 여백 없이 영상이 끝까지, 얕은 그림자, 만든 사람은 안 보여 줌
// 재생 여부 · 소리 · 실패는 SceneGrid가 정해서 내려 줌 (한 번에 한 칸만 재생하려고)
// 오른쪽 아래 ＋/✓(action)는 페이지가 채움 → 이 기능이 cards · decks를 import 안 해도 됨
import type { ReactNode } from "react";
import { Link } from "react-router";
import { SourceLink } from "../../../../components/SourceLink"; // 12/8: 원본 영상 링크
import { ThumbPlayer } from "../../../../components/ThumbPlayer";
import { youtubeLink, youtubeThumb } from "../../../../lib/youtube";
import type { SceneItem } from "../../types";
import styles from "./SceneTile.module.css";

// 12/7 유튜브 규정에 맞춤: 플레이어는 최소 200×200 · 플레이어 위에 덮는 버튼 금지 · 자동 재생은 사용자가 누른 뒤에만
//   → ▶를 눌러야 재생 (hover 무음 재생 없앰), 카드 최소 폭 356px(SceneGrid)이라 영상이 200px 이상 실제 크기
//   → ▶/■ · ＋/✓는 영상 아래 글 줄 오른쪽으로 (영상 위에 아무것도 안 올림), 🔇 없앰 (누른 뒤라 처음부터 소리 켬)
type Props = {
  scene: SceneItem;
  playing: boolean;
  failed?: string; // 재생 실패 사유 → "유튜브에서 보기"
  action?: ReactNode; // 오른쪽 버튼 (＋ / ✓)
  linkState?: unknown; // 공개 덱 화면에 넘길 state (뒤로 가기 정보)
  onPlay: () => void;
  onStop: () => void;
  onError: (message: string) => void;
  priority?: boolean; // 12/16: 첫 화면에 보이는 앞쪽 칸이면 true → 썸네일을 먼저 받음
};

export function SceneTile({ scene, playing, failed, action, linkState, onPlay, onStop, onError, priority = false }: Props) {
  const to = `/browse/${scene.deckId}`;
  return (
    <article className={styles.tile}>
      <div className={styles.media}>
        {playing ? (
          // 재생 중: 칸 크기 그대로(축소 없음) 플레이어만
          <ThumbPlayer videoId={scene.videoId} start={scene.startSeconds} end={scene.endSeconds} onEnd={onStop} onError={onError} />
        ) : (
          // 썸네일 = 덱으로 가는 링크
          <Link to={to} state={linkState} className={styles.thumbLink} tabIndex={-1} aria-hidden="true">
            {/* <img … loading="lazy" /> ← 12/16 주석: 첫 화면 칸까지 "나중에" 순위로 밀려서 앞쪽만 바로 받게 */}
            <img
              className={styles.thumb}
              src={youtubeThumb(scene.videoId)}
              alt=""
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
            />
          </Link>
        )}
      </div>

      <div className={styles.row}>
        <Link to={to} state={linkState} className={styles.text} aria-label={`${scene.deckTitle} 덱 열기 · ${scene.original}`}>
          <span className={styles.sentence}>{scene.original}</span>
          <span className={styles.deckTitle}>{scene.deckTitle}</span>
          {failed && (
            <a className={styles.failed} href={youtubeLink(scene.videoId, scene.startSeconds)} target="_blank" rel="noreferrer" title={failed} onClick={(e) => e.stopPropagation()}>
              재생할 수 없어요 · 유튜브에서 보기 ↗
            </a>
          )}
        </Link>
        <div className={styles.buttons}>
          {/* {!failed && <SourceLink videoId={scene.videoId} start={scene.startSeconds} />} ← 12/8 주석: 버튼 줄 → 아래 따로 한 줄로 */}
          {!failed && (
            <button
              type="button"
              className={playing ? `${styles.play} ${styles.playOn}` : styles.play}
              onClick={playing ? onStop : onPlay}
              aria-label={`${playing ? "재생 멈추기" : "장면 재생"} · ${scene.original}`}
              title={playing ? "멈추기" : "이 장면 재생"}
            >
              {playing ? "■" : "▶"}
            </button>
          )}
          {action}
        </div>
        {/* 12/8: 출처 — 덱 이름 줄 오른쪽 (버튼 아래 칸, .row grid). 글 링크 밖이라 <a> 안에 <a>가 아님
            재생 실패면 위 "유튜브에서 보기"가 같은 역할이라 숨김 */}
        {!failed && (
          <span className={styles.source}>
            <SourceLink videoId={scene.videoId} start={scene.startSeconds} label="YouTube" /> {/* 12/8: 칸이 좁아서 "원본" 뺌 → "YouTube ↗" */}
          </span>
        )}
      </div>

      {/* 12/8 주석: 따로 한 줄 → 덱 이름 줄 오른쪽으로
      {!failed && (
        <div className={styles.sourceRow}>
          <SourceLink videoId={scene.videoId} start={scene.startSeconds} />
        </div>
      )} */}
    </article>
  );
}

// 회색 칸 (처음 불러오는 동안 · 다음 묶음 받는 동안 같은 크기로 자리 잡기)
export function SceneTileSkeleton() {
  return (
    <div className={styles.tile} aria-hidden="true">
      <div className={`${styles.media} ${styles.skeleton}`} />
      <div className={styles.text} style={{ padding: "10px 12px 12px" }}>
        <span className={`${styles.skeletonLine} ${styles.skeleton}`} />
        <span className={`${styles.skeletonLine} ${styles.skeletonShort} ${styles.skeleton}`} />
      </div>
    </div>
  );
}
