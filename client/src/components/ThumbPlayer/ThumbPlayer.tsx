// components/ThumbPlayer/ThumbPlayer.tsx — 썸네일 칸 안에서 장면 구간(start~end 초)을 소리와 함께 재생
// 데이터를 모름 → 공용 components. 12/7부터 장면 카드(SceneTile)만 씀 (저장소 · 덱 상세는 ScenePreview 모달로)
// ▶를 누른 직후에 만들어져야 브라우저가 소리 나는 자동 재생을 허락함
// muted: 무음으로 재생 (12/6: 마우스만 올린 hover 재생은 브라우저가 소리를 막아서). 바꾸면 플레이어를 새로 안 만들고 소리만 켜고 끔
// 부모(썸네일 칸)는 position: relative 여야 하고, 이 컴포넌트는 그 칸을 가득 채움
// 12/8 터치 기기(폰): 플레이어를 만든 뒤에 시키는 재생은 아이폰이 막음 (로그 -1 → 3 → -1, 모달에서 먼저 재생한 뒤에만 됐음)
//   → 폰은 구간만 준비(cue)하고 유튜브 플레이어(조작 버튼 켬)를 보여 줘서 사용자가 빨간 ▶를 직접 탭 (ScenePlayer와 같은 방식). PC는 그대로
import { useEffect, useRef } from "react";
import { LOAD_FAILED, hideCaptions, loadYouTubeApi, playbackErrorMessage, type YTPlayer } from "../../lib/youtube";
import { toLoadArgs } from "../../lib/sceneRange"; // 12/8: 저장한 구간을 소수 그대로
import styles from "./ThumbPlayer.module.css";

// YouTube는 플레이어를 200×200px 이상으로 쓰라고 함 → 12/7: 축소 없이 칸 크기 그대로 (칸이 200px 이상이어야 함)
// 아래 값은 칸 크기를 못 읽었을 때만 쓰는 기본값
const BASE_W = 356;
const BASE_H = 200;
const READY_TIMEOUT_MS = 10_000; // 이 안에 준비 안 되면 불러오기 실패로 봄
// 12/8: 마우스 올리기(hover)가 안 되는 기기 = 폰·태블릿 (개발자 도구 폰 모드도 true · 켠 뒤 새로고침해야 반영)
const IS_TOUCH = typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;

type Props = {
  videoId: string;
  start: number; // 시작 초
  end: number; // 끝 초
  onEnd: () => void; // 구간이 끝났을 때 (썸네일로 되돌릴 때)
  onError: (message: string) => void; // 재생할 수 없을 때. 사람이 읽는 사유가 옴
  muted?: boolean; // 기본 false (소리 있음)
};

export function ThumbPlayer({ videoId, start, end, onEnd, onError, muted = false }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  // const [scale, setScale] = useState(0.3); ← 12/7 주석 (축소 안 함)

  // 부모가 다시 그려져도 플레이어를 새로 만들지 않게, 콜백은 ref로 들고 있음
  const callbacks = useRef({ onEnd, onError });
  useEffect(() => {
    callbacks.current = { onEnd, onError };
  });
  const mutedRef = useRef(muted); // 플레이어를 만들 때의 값 (muted가 바뀌어도 새로 만들지 않게 ref로)
  const playerRef = useRef<YTPlayer | null>(null); // 준비된 플레이어 (소리 켜고 끄기용)

  // muted가 바뀌면 지금 플레이어 소리만 켜고 끔
  useEffect(() => {
    mutedRef.current = muted;
    const p = playerRef.current;
    if (!p) return;
    try {
      if (muted) p.mute();
      else p.unMute();
    } catch {
      /* 이미 정리됐으면 무시 */
    }
  }, [muted]);

  // 칸 너비에 맞춰 축소 비율을 정함. 칸 크기가 바뀌면 다시 계산함
  // (12/7 주석) 예전: 356×200으로 만들고 칸 폭에 맞춰 transform: scale로 축소 → 유튜브 규정(최소 200×200) 위반
  // useLayoutEffect(() => {
  //   const el = box.current;
  //   if (!el) return;
  //   const fit = () => setScale(el.clientWidth / BASE_W);
  //   fit();
  //   const ro = new ResizeObserver(fit);
  //   ro.observe(el);
  //   return () => ro.disconnect();
  // }, []);

  // 플레이어 만들기 → 재생 → 끝나거나 없어지면 정리함
  useEffect(() => {
    const parent = holder.current;
    if (!parent) return;
    let dead = false; // 컴포넌트가 사라진 뒤엔 아무것도 안 함
    let settled = false; // 준비됐거나 오류가 난 뒤엔 불러오기 실패 타이머가 안 울리게
    let player: YTPlayer | undefined;
    const slot = document.createElement("div"); // API가 이 자리를 iframe으로 바꿔 줌
    parent.append(slot);

    const fail = (message: string) => {
      if (dead) return;
      settled = true;
      callbacks.current.onError(message);
    };

    const timeout = window.setTimeout(() => !settled && fail(LOAD_FAILED), READY_TIMEOUT_MS);
    // 끝 신호를 못 받는 경우를 대비한 안전장치 (구간 길이 + 5초 뒤엔 끝난 걸로 봄)
    // const endTimer = window.setTimeout(() => !dead && callbacks.current.onEnd(), (Math.ceil(end) - Math.floor(start) + 5) * 1000);
    //   ← 12/8 주석: 만들 때부터 세면 폰에서 사용자가 ▶를 누르기도 전에 닫힘 (느린 로딩에서도 일찍 끝남)
    let endTimer = 0; // 12/8: 재생(1)이 시작된 뒤부터 셈 (구간 길이 + 3초)

    loadYouTubeApi()
      .then((YT) => {
        if (dead) return;
        player = new YT.Player(slot, {
          // 12/7: 칸 실제 크기 그대로 (축소 X). CSS(.holder iframe)가 칸을 가득 채움
          width: box.current?.clientWidth || BASE_W,
          height: box.current?.clientHeight || BASE_H,
          videoId,
          playerVars: {
            // start: Math.floor(start), end: Math.ceil(end), ← 12/8 주석: 정수만 받아서 최대 1초씩 넓게 재생됨
            start: Math.floor(start), // 처음 불러올 때 대략 그 근처부터 (정확한 구간은 onReady의 loadVideoById가 정함)
            // autoplay: 1, ← 12/8 주석: 폰은 어차피 막혀서 자동 재생 안 함
            autoplay: IS_TOUCH ? 0 : 1,
            // controls: 0, ← 12/8 주석: 폰은 유튜브 ▶를 직접 눌러야 재생돼서 조작 버튼 필요 (0이면 ▶가 보여도 안 눌림)
            controls: IS_TOUCH ? 1 : 0, // PC: 조작 버튼 숨김 (멈춤은 옆의 ■ 버튼으로)
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            iv_load_policy: 3,
            rel: 0,
            playsinline: 1, // 폰에서 전체 화면으로 안 바뀜
            cc_load_policy: 0, // 자막 기본으로 안 띄움 (정답 스포 방지)
            mute: mutedRef.current ? 1 : 0, // 무음으로 시작 (hover 재생)
          },
          events: {
            onReady: (e) => {
              console.log("[ThumbPlayer] ready · muted:", mutedRef.current); // 🤔 12/8 임시 로그 → 원인 찾으면 지우기
              settled = true;
              playerRef.current = e.target;
              if (mutedRef.current) e.target.mute(); // 준비되는 사이에 바뀐 값도 반영
              else e.target.unMute();
              hideCaptions(e.target); // 자막 끄기
              // e.target.playVideo(); ← 12/8 주석
              // e.target.loadVideoById(toLoadArgs(videoId, start, end)); ← 12/8 주석: 폰에서 막힘 → 기기별로 나눔
              if (IS_TOUCH) e.target.cueVideoById(toLoadArgs(videoId, start, end)); // 폰: 구간만 준비 → 사용자가 빨간 ▶ 탭
              else e.target.loadVideoById(toLoadArgs(videoId, start, end)); // PC: 저장한 소수 구간으로 다시 불러와 바로 재생 · endSeconds에서 ENDED
            },
            onStateChange: (e) => {
              // 🤔 12/8 임시 로그(구현됨): 홈 장면 카드 안 재생 상태 순서 확인용 → 원인 찾으면 지우기
              //    -1 시작 전 · 0 끝 · 1 재생 · 2 일시정지 · 3 불러오는 중 · 5 준비됨(cue)
              console.log("[ThumbPlayer] state", e.data);
              if (e.data === 1 && !endTimer) {
                // 12/8: 실제 재생이 시작된 뒤부터 안전장치를 셈
                endTimer = window.setTimeout(() => !dead && callbacks.current.onEnd(), (end - start + 3) * 1000);
              }
              if (e.data === 1) hideCaptions(e.target); // 재생 시작 → 자막 모듈이 다시 올라올 수 있어서 한 번 더
              if (e.data === YT.PlayerState.ENDED && !dead) callbacks.current.onEnd();
            },
            onError: (e) => fail(playbackErrorMessage(e.data)),
          },
        });
      })
      .catch(() => fail(LOAD_FAILED));

    return () => {
      dead = true;
      playerRef.current = null;
      window.clearTimeout(timeout);
      window.clearTimeout(endTimer);
      try {
        player?.destroy();
      } catch {
        /* 이미 정리됐으면 무시 */
      }
      slot.remove();
    };
  }, [videoId, start, end]); // 영상이나 구간이 바뀌면 플레이어를 새로 만듦

  return (
    <div ref={box} className={styles.box}>
      {/* <div … style={{ width: BASE_W, height: BASE_H, transform: `scale(${scale})` }} /> ← 12/7 주석 (축소) */}
      {/* <div ref={holder} className={styles.holder} /> ← 12/8 주석: 폰은 유튜브 ▶를 탭해야 해서 누를 수 있게 */}
      <div ref={holder} className={IS_TOUCH ? `${styles.holder} ${styles.tappable}` : styles.holder} />
    </div>
  );
}
// 쓰는 법: <CardRow card={c} media={playing === c.id && <ThumbPlayer videoId={c.videoId} start={c.startSeconds} end={c.endSeconds} onEnd={stop} onError={setPlayError} />} />
