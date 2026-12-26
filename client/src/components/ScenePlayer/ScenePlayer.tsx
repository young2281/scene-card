// components/ScenePlayer/ScenePlayer.tsx — 장면 구간(start~end 초)을 유튜브 플레이어로 재생. 데이터를 모름 → 공용
// 이전 플레이어(노란 ▶ + 덮개, 카드마다 새로 만듦)를 대체함 → 바꾼 이유 · 측정 결과는 "ScenePlayer 개선 기록" 문서
//
// 설계
//   재생 시작 · 일시정지는 유튜브 ▶가 함 (PC · 폰 같음, autoplay 없음) → 우리 덮개 · 노란 ▶ 없음
//   플레이어 재사용: 구간(videoId · start · end)이 바뀌면 iframe을 부수지 않고 새 구간만 cue
//   자막은 항상 끔 (cc_load_policy: 0 + 준비됐을 때 · 재생이 시작될 때 hideCaptions)
//
// 상태 (playerReducer.ts): 준비중(플레이어를 만드는 중이거나 구간 cue가 끝나기 전) · 준비완료(유튜브 ▶를 누를 수 있음, cue 끝 = 5) · 에러(+사유)
//   재생 중인지는 상태로 안 들고 있음: 화면을 유튜브가 그리고, 우리 화면은 달라질 게 없어서
//
// ref를 쓰는 이유: 유튜브 이벤트 함수는 플레이어를 만들 때 한 번만 등록됨 → 그 안에서 state · props를 읽으면 처음 값에 고정(stale closure)
//   holder: 플레이어가 들어갈 DOM 자리 · playerRef: 플레이어 객체(재사용)
//   creatingRef: API 스크립트를 받는 중(아직 플레이어 없음)인지 → 그 사이 구간이 바뀌어도 또 만들지 않게
//   genRef: 화면에서 사라지면 숫자를 올려서, 그 전에 시작한 만들기가 늦게 끝나도 무시하게
//   rangeRef · loopRef · onEndRef: 이벤트 함수 안에서 최신 구간 · 반복 · 콜백 읽기
import { useEffect, useReducer, useRef, useState } from "react";
import {
  LOAD_FAILED,
  hideCaptions,
  loadYouTubeApi,
  playbackErrorMessage,
  youtubeLink,
  type YTPlayer,
} from "../../lib/youtube";
import { SourceLink } from "../SourceLink";
import { toLoadArgs } from "../../lib/sceneRange";
import { playerReducer, type PlayerState } from "./playerReducer";
import styles from "./ScenePlayer.module.css";

// 유튜브 onStateChange 숫자 (YT.PlayerState): 1 재생 시작 · 0 끝 · 5 cue 끝(준비완료). 나머지(-1 · 2 · 3)는 안 씀
const PLAYING = 1;
const ENDED = 0;
const CUED = 5;

const INITIAL: PlayerState = { status: "준비중" };

// 🤔 임시 로그(구현됨): 새 플레이어가 "준비중"에서 안 넘어가는 원인 찾기용 → 원인 찾고 고치면 log 호출과 함께 지우기
const log = (...args: unknown[]) => console.log("[ScenePlayer new]", ...args);

type Props = {
  videoId: string;
  start: number; // 시작 초
  end: number; // 끝 초
  compact?: boolean; // 수정 창 안 같은 작은 크기
  onEnd?: () => void; // 구간이 끝났을 때 (반복이 켜져 있으면 안 부름)
  source?: boolean; // 플레이어 아래 "YouTube 원본 ↗"
  repeat?: boolean; // 플레이어 아래 🔁 구간 반복 버튼을 보일지
};

export function ScenePlayer({
  videoId,
  start,
  end,
  compact = false,
  onEnd,
  source = false,
  repeat = true,
}: Props) {
  const [playerState, dispatch] = useReducer(playerReducer, INITIAL);
  const [loop, setLoop] = useState(false); // 반복 토글 (버튼 모양이 바뀌니 state)

  const holder = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const creatingRef = useRef(false);
  const genRef = useRef(0);
  const rangeRef = useRef({ videoId, start, end });
  const loopRef = useRef(loop);
  const onEndRef = useRef(onEnd);

  // 렌더링마다 최신 값으로 갈아 끼움 (아래 구간 effect보다 먼저 선언 → 같은 렌더링에서 먼저 실행됨)
  useEffect(() => {
    rangeRef.current = { videoId, start, end };
    loopRef.current = loop;
    onEndRef.current = onEnd;
  });

  // 플레이어 만들기: API 스크립트 → new YT.Player → onReady에서 최신 구간 cue
  function createPlayer() {
    const el = holder.current;
    if (!el) {
      log("createPlayer: holder 없음 → 중단");
      return;
    }
    const gen = genRef.current; // 이 만들기가 시작될 때의 번호 (화면에서 사라지면 바뀜)
    creatingRef.current = true;
    log("createPlayer 시작 · gen", gen);
    dispatch({ type: "준비중 신호" });

    loadYouTubeApi()
      .then((YT) => {
        log("API 불러옴 · 이 만들기 gen", gen, "· 지금 gen", genRef.current);
        if (gen !== genRef.current) {
          log("→ 화면에서 사라진 뒤라 이 만들기는 무시");
          return;
        }
        const slot = document.createElement("div"); // API가 이 자리를 iframe으로 바꿈 (React가 관리하는 holder는 그대로 둠)
        el.append(slot);
        log(
          "new YT.Player 호출 · videoId",
          rangeRef.current.videoId,
          "· holder 안 자식 수",
          el.childElementCount,
        );
        new YT.Player(slot, {
          width: 640,
          height: 360,
          videoId: rangeRef.current.videoId,
          playerVars: {
            controls: 1, // 유튜브 ▶ · 진행 바 (재생은 사용자가 이걸로)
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
              log(
                "onReady · 이 플레이어 gen",
                gen,
                "· 지금 gen",
                genRef.current,
              );
              if (gen !== genRef.current) {
                // 만드는 중에 화면에서 사라졌음 → 늦게 온 플레이어는 바로 정리
                try {
                  e.target.destroy();
                } catch {
                  /* 이미 정리됐으면 무시 */
                }
                return;
              }
              playerRef.current = e.target;
              creatingRef.current = false;
              hideCaptions(e.target);
              const r = rangeRef.current; // 만드는 동안 카드가 바뀌었어도 마지막 구간으로
              e.target.cueVideoById(toLoadArgs(r.videoId, r.start, r.end));
            },
            onStateChange: (e) => {
              log(
                "onStateChange",
                e.data,
                "· gen",
                gen,
                "· 지금 gen",
                genRef.current,
              );
              if (gen !== genRef.current) return;
              if (e.data === CUED) dispatch({ type: "준비완료 신호" });
              if (e.data === PLAYING) hideCaptions(e.target); // 재생이 시작되면 자막 모듈이 다시 올라올 수 있어서
              if (e.data === ENDED) {
                const r = rangeRef.current;
                const args = toLoadArgs(r.videoId, r.start, r.end);
                if (loopRef.current) {
                  e.target.loadVideoById(args); // 반복: 같은 구간을 처음부터 다시 재생
                  // 🤔 미구현: 폰(아이폰)은 사용자가 누르지 않은 재생을 막을 수 있음 → 실제 폰으로 확인 필요
                } else {
                  e.target.cueVideoById(args); // 끝: 시작점으로 준비 → 유튜브 ▶로 다시 듣기
                  onEndRef.current?.();
                }
              }
            },
            onError: (e) => {
              log(
                "onError 코드",
                e.data,
                "· gen",
                gen,
                "· 지금 gen",
                genRef.current,
              );
              if (gen !== genRef.current) return;
              // 플레이어는 남아 있음 → 다음 구간은 cue로 회복
              playerRef.current = e.target;
              creatingRef.current = false;
              dispatch({
                type: "에러 신호",
                message: playbackErrorMessage(e.data),
              });
            },
          },
        });
      })
      .catch((err) => {
        log("API 불러오기 실패", err);
        if (gen !== genRef.current) return;
        creatingRef.current = false; // 다음 구간이 바뀔 때 다시 만들기
        dispatch({ type: "에러 신호", message: LOAD_FAILED });
      });
  }

  // 구간 effect: 처음 화면에 뜰 때 + 구간이 바뀔 때
  //   플레이어 있음 → 새 구간 cue · 없음 + 만드는 중 → 기다림(onReady가 최신 구간으로 cue) · 없음 + 안 만드는 중 → 만들기
  //   구간이 바뀌면 cue하고 준비중 신호 → cue가 끝나면(onStateChange 5) 준비완료
  useEffect(() => {
    const player = playerRef.current;
    log(
      "새로운 카드 effect · 플레이어",
      player ? "있음" : "없음",
      "· 만드는 중",
      creatingRef.current,
      "· 구간",
      videoId,
      start,
      end,
    );
    if (player) {
      player.cueVideoById(toLoadArgs(videoId, start, end));
      dispatch({ type: "준비중 신호" });
    } else if (!creatingRef.current) {
      createPlayer();
    }
    // createPlayer는 ref만 읽어서 매 렌더링 새로 만들어져도 결과가 같음 → 의존성에서 뺌
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, start, end]);

  // 정리 effect: 화면에서 사라질 때만 플레이어를 부숨 (구간이 바뀔 때는 안 부숨 → 재사용)
  useEffect(() => {
    log("정리 effect 로 부술지 말지");
    return () => {
      log(
        "정리 effect cleanup (화면에서 사라짐) · gen",
        genRef.current,
        "→",
        genRef.current + 1,
      );
      genRef.current += 1; // 진행 중인 만들기 · 이벤트 무시
      creatingRef.current = false;
      try {
        playerRef.current?.destroy();
      } catch {
        /* 이미 정리됐으면 무시 */
      }
      playerRef.current = null;
    };
  }, []);

  return (
    <div className={styles.wrap}>
      {/* data-player-status: E2E가 "준비완료까지 걸린 시간"을 재는 표시 */}
      <div
        className={compact ? `${styles.box} ${styles.compact}` : styles.box}
        data-player-status={playerState.status}
      >
        <div ref={holder} className={styles.frame} />
        {playerState.status === "에러" && (
          <p className={styles.error} role="alert">
            ⚠ {playerState.message} ·{" "}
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
      {repeat && (
        <div className={styles.controls}>
          <button
            type="button"
            className={loop ? `${styles.loop} ${styles.loopOn}` : styles.loop}
            onClick={() => setLoop((v) => !v)}
            aria-pressed={loop}
            aria-label="구간 반복 재생"
          >
            {/* 순환 화살표 두 개 (위: 오른쪽으로 · 아래: 왼쪽으로) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17 2l4 4-4 4" />
              <path d="M3 11V9a3 3 0 0 1 3-3h15" />
              <path d="M7 22l-4-4 4-4" />
              <path d="M21 13v2a3 3 0 0 1-3 3H3" />
            </svg>
            <span>반복</span>
          </button>
        </div>
      )}
      {source && <SourceLink videoId={videoId} start={start} />}
    </div>
  );
}
