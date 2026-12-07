// components/ScenePlayer/ScenePlayer.tsx — 큰 화면에서 장면 구간(start~end 초)만 재생. 데이터를 모름 → 공용
// 처음엔 썸네일 + ▶, 누르면 YouTube 플레이어로 그 구간만 재생, 끝나면 바로 썸네일로 돌아옴
// IFrame API로 직접 다룸: 그냥 embed면 끝난 뒤 YouTube의 "다시 보기"가 떠서, 누르면 영상 처음(구간 밖)부터 재생됨
// 구간이 바뀌면 쓰는 쪽이 key를 바꿔서 새로 그려야 함
import { useEffect, useRef, useState } from "react";
import { LOAD_FAILED, hideCaptions, loadYouTubeApi, playbackErrorMessage, youtubeLink, type YTPlayer } from "../../lib/youtube";
import { SourceLink } from "../SourceLink"; // 12/8: 원본 영상 링크
import { toLoadArgs } from "../../lib/sceneRange"; // 12/8: 저장한 구간을 소수 그대로
import { formatClock } from "../../lib/time";
import styles from "./ScenePlayer.module.css";

type Props = {
  videoId: string;
  start: number; // 시작 초
  end: number; // 끝 초
  compact?: boolean; // 수정 창 안 같은 작은 크기
  chip?: boolean; // 아래 "구간 재생" 버튼을 보일지 (기본 보임)
  autoplay?: boolean; // 처음부터 바로 재생 (버튼을 누른 직후에 만들어질 때만)
  onEnd?: () => void; // 구간이 끝났을 때 (썸네일로 돌아온 뒤)
  source?: boolean; // 12/8: 플레이어 아래 "YouTube 원본 ↗" (재생 모달에서 켬)
};

export function ScenePlayer({ videoId, start, end, compact = false, chip = true, autoplay = false, onEnd, source = false }: Props) {
  const [playing, setPlaying] = useState(autoplay);
  const [error, setError] = useState(""); // 재생할 수 없을 때 사유
  const holder = useRef<HTMLDivElement>(null);
  const onEndRef = useRef(onEnd); // 부모가 다시 그려져도 플레이어를 새로 만들지 않게 ref로 들고 있음
  useEffect(() => {
    onEndRef.current = onEnd;
  });

  // 재생 중일 때만 플레이어를 만들고, 끝나면(또는 화면에서 사라지면) 없앰
  useEffect(() => {
    if (!playing || !holder.current) return;
    let dead = false;
    let player: YTPlayer | undefined;
    const slot = document.createElement("div"); // API가 이 자리를 iframe으로 바꿔 줌
    holder.current.append(slot);
    const stop = () => {
      if (dead) return;
      setPlaying(false);
      onEndRef.current?.();
    };
    const fail = (message: string) => {
      if (dead) return;
      setError(message);
      setPlaying(false);
    };
    // 끝 신호를 못 받는 경우를 대비한 안전장치 (구간 길이 + 3초)
    const endTimer = window.setTimeout(stop, (Math.ceil(end) - Math.floor(start) + 3) * 1000);

    loadYouTubeApi()
      .then((YT) => {
        if (dead) return;
        player = new YT.Player(slot, {
          width: 640,
          height: 360,
          videoId,
          playerVars: {
            // start: Math.floor(start), end: Math.ceil(end), ← 12/8 주석: 정수만 받아서 최대 1초씩 넓게 재생됨
            start: Math.floor(start), // 처음 불러올 때 대략 그 근처부터 (정확한 구간은 onReady의 loadVideoById가 정함)
            autoplay: 1,
            controls: 0,
            rel: 0,
            playsinline: 1,
            modestbranding: 1,
            iv_load_policy: 3,
            fs: 0,
            disablekb: 1,
            cc_load_policy: 0, // 자막 기본으로 안 띄움 (정답 스포 방지)
          },
          events: {
            onReady: (e) => {
              hideCaptions(e.target); // 자막 끄기
              // e.target.playVideo(); ← 12/8 주석
              e.target.loadVideoById(toLoadArgs(videoId, start, end)); // 저장한 소수 구간으로 다시 불러와 바로 재생 · endSeconds에서 ENDED
            },
            onStateChange: (e) => {
              if (e.data === 1) hideCaptions(e.target); // 재생이 시작되면 자막 모듈이 다시 올라올 수 있어서 한 번 더
              if (e.data === YT.PlayerState.ENDED) stop();
            }, // 구간 끝 → 바로 썸네일로 (YouTube "다시 보기" 안 보임)
            onError: (e) => fail(playbackErrorMessage(e.data)),
          },
        });
      })
      .catch(() => fail(LOAD_FAILED));

    return () => {
      dead = true;
      window.clearTimeout(endTimer);
      try {
        player?.destroy();
      } catch {
        /* 이미 정리됐으면 무시 */
      }
      slot.remove();
    };
  }, [playing, videoId, start, end]);

  const play = () => {
    setError("");
    setPlaying(true);
  };

  return (
    <div className={styles.wrap}>
      <div className={compact ? `${styles.box} ${styles.compact}` : styles.box}>
        {playing ? (
          <div ref={holder} className={styles.frame} />
        ) : (
          <>
            <img className={styles.thumb} src={`https://img.youtube.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`} alt="" />
            <button type="button" className={styles.bigPlay} onClick={play} aria-label="장면 구간 재생">
              {/* ▶ 모양이 칸 가운데 오도록 그린 삼각형 (가로 6.5~17.5 → 가운데 12) */}
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6.5 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L8 4.64a1 1 0 0 0-1.5.86z" />
              </svg>
            </button>
            {error && (
              <p className={styles.error} role="alert">
                ⚠ {error} ·{" "}
                <a href={youtubeLink(videoId, start)} target="_blank" rel="noreferrer">
                  YouTube에서 열기
                </a>
              </p>
            )}
          </>
        )}
      </div>

      {chip && (
        <button type="button" className={styles.chip} onClick={play}>
          <span aria-hidden="true">🔊</span>
          <span className={styles.time}>
            {formatClock(start)} – {formatClock(end)}
          </span>
          <span className={styles.chipLabel}>{playing ? "재생 중" : "구간 재생"}</span>
        </button>
      )}

      {/* 12/8: 출처 — 원본 영상을 그 장면 시각부터 새 탭으로 */}
      {source && <SourceLink videoId={videoId} start={start} />} {/* "YouTube 원본 ↗" (12/8: 이전 "출처: YouTube에서 이 장면 보기") */}
    </div>
  );
}
