// components/ScenePlayer/ScenePlayer.tsx — 큰 화면에서 장면 구간(start~end 초)만 재생. 데이터를 모름 → 공용
// 처음엔 썸네일 + ▶, 누르면 YouTube 플레이어로 그 구간만 재생, 끝나면 바로 썸네일로 돌아옴
// 12/8 모바일 재생: 폰 브라우저는 "누른 그 순간"에 나간 재생 명령만 소리 있는 재생으로 허용함
//   이전: ▶ → playing=true → (비동기) API 로드 → 플레이어 생성 → onReady에서 재생 ← 너무 늦어서 폰에서 막힘
//   지금: 화면에 뜰 때 플레이어를 미리 만들고 구간만 준비(cue) → ▶ 클릭 안에서 바로 loadVideoById
//         autoplay(모달)는 준비되면 바로 시도 → 1.5초 안에 재생이 안 시작되면(폰에서 막힘) 썸네일 + ▶를 다시 보여 줌
// 12/8 터치 기기(폰): 우리 ▶로 시킨 재생은 ▶를 바로 눌러도 막힘 (로그 -1 → 3 → -1로 확인)
//   → 폰은 우리 ▶ · 칩을 숨기고 유튜브 플레이어(조작 버튼 켬)를 그대로 보여 줘서 사용자가 직접 탭하게 함. PC는 그대로
// IFrame API로 직접 다룸: 그냥 embed면 끝난 뒤 YouTube의 "다시 보기"가 떠서, 누르면 영상 처음(구간 밖)부터 재생됨
// 구간이 바뀌면 쓰는 쪽이 key를 바꿔서 새로 그려야 함
import { useEffect, useRef, useState } from "react";
import {
  LOAD_FAILED,
  hideCaptions,
  loadYouTubeApi,
  playbackErrorMessage,
  youtubeLink,
  type YTPlayer,
} from "../../lib/youtube";
import { SourceLink } from "../SourceLink"; // 12/8: 원본 영상 링크
import { toLoadArgs } from "../../lib/sceneRange"; // 12/8: 저장한 구간을 소수 그대로
import { formatClock } from "../../lib/time";
import styles from "./ScenePlayer.module.css";

// 12/8: 마우스 올리기(hover)가 안 되는 기기 = 폰·태블릿 (개발자 도구 폰 모드도 true)
const IS_TOUCH =
  typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;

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

export function ScenePlayer({
  videoId,
  start,
  end,
  compact = false,
  chip = true,
  autoplay = false,
  onEnd,
  source = false,
}: Props) {
  // const [playing, setPlaying] = useState(autoplay); ← 12/8 주석: 이제 playing = "썸네일을 걷고 영상을 보여 주는 중"
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(""); // 재생할 수 없을 때 사유
  // const [needTap, setNeedTap] = useState(false); ← 12/8 주석: 1.5초 기다린 뒤 안내하는 방식 → 터치 기기는 처음부터 유튜브 ▶로 바꿈
  const [ready, setReady] = useState(false); // 12/8: 플레이어 준비 끝 (폰: 그 전까진 썸네일 덮개로 검은 화면을 가림)
  const holder = useRef<HTMLDivElement>(null);
  const onEndRef = useRef(onEnd); // 부모가 다시 그려져도 플레이어를 새로 만들지 않게 ref로 들고 있음
  useEffect(() => {
    onEndRef.current = onEnd;
  });
  const playRef = useRef<() => void>(() => {}); // ▶ 버튼이 부를 재생 함수 (플레이어가 만들어지면 채워짐)

  // 12/8: 화면에 뜨면 플레이어를 미리 만들어 둠 (재생은 아직 안 함) · 화면에서 사라지면 없앰
  useEffect(() => {
    if (!holder.current) return;
    let dead = false;
    let player: YTPlayer | undefined; // 준비(onReady)되면 채워짐
    let wantPlay = autoplay; // 준비되기 전에 ▶를 눌렀거나 autoplay면 true → 준비되자마자 재생 시도
    let started = false; // 이번 재생이 실제로 시작됐는지 (PLAYING 신호를 받았는지)
    let endTimer: number | undefined; // 끝 신호를 못 받는 경우 안전장치 (재생이 시작된 뒤부터 셈)
    let checkTimer: number | undefined; // 재생 시도 후 1.5초 안에 시작했는지 확인
    const slot = document.createElement("div"); // API가 이 자리를 iframe으로 바꿔 줌
    holder.current.append(slot);

    const clearTimers = () => {
      window.clearTimeout(endTimer);
      window.clearTimeout(checkTimer);
      endTimer = undefined;
    };
    // 구간 끝 (또는 안전장치) → 멈추고 썸네일로
    const stop = () => {
      if (dead) return;
      clearTimers();
      started = false;
      try {
        player?.pauseVideo(); // 안전장치로 끝냈을 때 뒤에서 소리가 계속 나지 않게
      } catch {
        /* 무시 */
      }
      // setNeedTap(false); ← 12/8 주석 (안내 방식 뺌)
      if (IS_TOUCH) {
        // 12/8 폰: 덮개를 다시 덮지 않고 구간 처음으로 다시 준비 → 유튜브 ▶로 바로 다시 볼 수 있음
        player?.cueVideoById(toLoadArgs(videoId, start, end));
      } else {
        setPlaying(false);
      }
      onEndRef.current?.();
    };
    const fail = (message: string) => {
      if (dead) return;
      clearTimers();
      setError(message);
      setPlaying(false);
    };
    // 재생 시도: ▶ 클릭 안에서 불리면 폰에서도 "사용자가 누른 재생"으로 인정됨
    const play = () => {
      console.log("[ScenePlayer] play() · player 준비됨:", !!player); // 🤔 12/8 임시 로그 → 원인 찾으면 지우기
      setError("");
      if (!player) {
        wantPlay = true; // 아직 준비 전 → 준비되면 바로 시도 (이때는 폰에서 막힐 수 있음 → 아래 확인 타이머가 ▶를 다시 보여 줌)
        setPlaying(true);
        return;
      }
      started = false;
      setPlaying(true); // 썸네일을 걷고 영상 자리를 보여 줌
      player.loadVideoById(toLoadArgs(videoId, start, end)); // 저장한 소수 구간 그대로 · endSeconds에서 ENDED
      window.clearTimeout(checkTimer);
      checkTimer = window.setTimeout(() => {
        // ← 12/8 주석: 막히면 cue + setNeedTap(true) + setPlaying(true)로 유튜브 ▶ 안내 (터치 기기 분기로 대신함)
        // 1.5초 안에 시작 안 함 → 썸네일 + ▶를 다시 보여 줌 (이제 PC에서만 지나는 길: 폰은 play()를 안 부름)
        if (!dead && !started) setPlaying(false);
      }, 1500);
    };
    playRef.current = play;

    loadYouTubeApi()
      .then((YT) => {
        if (dead) return;
        new YT.Player(slot, {
          width: 640,
          height: 360,
          videoId,
          playerVars: {
            // start: Math.floor(start), end: Math.ceil(end), ← 12/8 주석: 정수만 받아서 최대 1초씩 넓게 재생됨
            start: Math.floor(start), // 처음 불러올 때 대략 그 근처부터 (정확한 구간은 cue · loadVideoById가 정함)
            // autoplay: 1, ← 12/8 주석: 미리 만들어 두는 거라 자동 재생 안 함 (재생은 play()가)
            // controls: 0, ← 12/8 주석: 폰은 유튜브 ▶를 직접 눌러야 재생돼서 조작 버튼이 필요함 (0이면 ▶가 보여도 안 눌림)
            controls: IS_TOUCH ? 1 : 0,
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
              console.log("[ScenePlayer] ready · autoplay:", wantPlay); // 🤔 12/8 임시 로그 → 원인 찾으면 지우기
              if (dead) return;
              player = e.target;
              hideCaptions(e.target); // 자막 끄기
              // e.target.loadVideoById(toLoadArgs(videoId, start, end)); ← 12/8 주석: 준비만 하고 재생은 ▶(또는 autoplay)에서
              e.target.cueVideoById(toLoadArgs(videoId, start, end)); // 구간만 준비 (재생 X)
              setReady(true); // 12/8
              // if (wantPlay) play(); ← 12/8 주석: 폰은 스크립트 재생이 항상 막혀서 시도 안 함
              if (wantPlay && !IS_TOUCH) play();
            },
            onStateChange: (e) => {
              // 🤔 12/8 임시 로그(구현됨): 재생 상태가 어떤 순서로 바뀌는지 확인용 → 원인 찾으면 지우기
              //    -1 시작 전 · 0 끝 · 1 재생 · 2 일시정지 · 3 불러오는 중 · 5 준비됨(cue)
              console.log("[ScenePlayer] state", e.data, "started:", started);
              if (e.data === 1) {
                // 1 = PLAYING (실제로 재생 시작)
                // setNeedTap(false); ← 12/8 주석 (안내 방식 뺌)
                hideCaptions(e.target); // 재생이 시작되면 자막 모듈이 다시 올라올 수 있어서 한 번 더
                if (!started) {
                  started = true;
                  window.clearTimeout(checkTimer);
                  // 안전장치는 재생이 시작된 뒤부터 (12/8: 이전엔 로딩 전부터 세서 느린 폰에서 재생 전에 끝나 버림)
                  endTimer = window.setTimeout(stop, (end - start + 3) * 1000);
                }
              }
              if (e.data === YT.PlayerState.ENDED) stop(); // 구간 끝 → 바로 썸네일로 (YouTube "다시 보기" 안 보임)
            },
            onError: (e) => fail(playbackErrorMessage(e.data)),
          },
        });
      })
      .catch(() => fail(LOAD_FAILED));

    return () => {
      dead = true;
      clearTimers();
      playRef.current = () => {};
      try {
        player?.destroy();
      } catch {
        /* 이미 정리됐으면 무시 */
      }
      slot.remove();
    };
  }, [videoId, start, end, autoplay]);

  const play = () => playRef.current(); // 클릭 처리 안에서 바로 재생 명령까지 감

  return (
    <div className={styles.wrap}>
      <div className={compact ? `${styles.box} ${styles.compact}` : styles.box}>
        {/* 12/8: 플레이어 자리는 항상 있음 (미리 만들어 둠) · 재생 전엔 아래 썸네일 덮개가 가림 */}
        <div ref={holder} className={styles.frame} />
        {/* 12/8: 폰에서 스크립트 재생이 막혔을 때만 → 유튜브 ▶를 직접 누르라고 안내 (탭은 통과시킴) */}
        {/* {needTap && <p className={styles.tapHint}>영상의 ▶를 한 번 더 눌러 주세요</p>} ← 12/8 주석 (안내 방식 뺌) */}
        {/* {!playing && ( ← 12/8 주석: 폰은 준비될 때까지만 덮개 (그 뒤엔 유튜브 플레이어 그대로) */}
        {(IS_TOUCH ? !ready : !playing) && (
          <div className={styles.cover}>
            <img
              className={styles.thumb}
              src={`https://img.youtube.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`}
              alt=""
            />
            {/* 12/8: 폰은 우리 ▶ 없음 (눌러도 재생이 막힘) */}
            {!IS_TOUCH && (
              <button
                type="button"
                className={styles.bigPlay}
                onClick={play}
                aria-label="장면 구간 재생"
              >
                {/* ▶ 모양이 칸 가운데 오도록 그린 삼각형 (가로 6.5~17.5 → 가운데 12) */}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6.5 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L8 4.64a1 1 0 0 0-1.5.86z" />
                </svg>
              </button>
            )}
            {error && (
              <p className={styles.error} role="alert">
                ⚠ {error} ·{" "}
                <a
                  href={youtubeLink(videoId, start)}
                  target="_blank"
                  rel="noreferrer"
                >
                  YouTube에서 열기
                </a>
              </p>
            )}
          </div>
        )}
      </div>
      {/* {chip && ( ← 12/8 주석: 칩도 우리 버튼이라 폰에선 재생이 막힘 → 폰에서는 숨김 */}
      {chip && !IS_TOUCH && (
        <button type="button" className={styles.chip} onClick={play}>
          <span aria-hidden="true">🔊</span>
          <span className={styles.time}>
            {formatClock(start)} – {formatClock(end)}
          </span>
          <span className={styles.chipLabel}>
            {playing ? "재생 중" : "구간 재생"}
          </span>
        </button>
      )}
      {/* 12/8: 출처 — 원본 영상을 그 장면 시각부터 새 탭으로 */}
      {source && <SourceLink videoId={videoId} start={start} />}{" "}
      {/* "YouTube 원본 ↗" (12/8: 이전 "출처: YouTube에서 이 장면 보기") */}
    </div>
  );
}
