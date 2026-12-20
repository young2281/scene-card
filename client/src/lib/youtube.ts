// lib/youtube.ts — YouTube IFrame Player API 불러오기 + 재생 안 될 때 안내 문구 + 썸네일 · 링크 주소
// 그냥 <iframe>으로 넣으면 오류가 나도 우리가 모름 → 안내를 띄우려면 이 API가 필요함
// React · 기능을 모르는 공용 도구라 lib에 둠 (저장소 · 덱 · 복습 화면이 같이 씀)

export interface YTPlayer {
  playVideo(): void;
  // 12/8: 구간을 소수 초로 지정해서 불러오고 바로 재생 (playerVars start · end는 정수만 받음)
  loadVideoById(args: { videoId: string; startSeconds?: number; endSeconds?: number }): void;
  cueVideoById(args: { videoId: string; startSeconds?: number; endSeconds?: number }): void; // 12/8: 구간만 준비 (재생 X) → ▶ 누르는 순간 바로 재생하려고
  pauseVideo(): void; // 12/8: 안전장치로 끝낼 때 소리 멈춤
  destroy(): void;
  mute(): void; // 소리 끄기 (12/6: 장면 둘러보기 hover 재생은 무음으로 시작)
  unMute(): void;
  unloadModule?(name: string): void; // 공식 문서엔 없지만 동작함: "captions" · "cc"를 내리면 자막이 꺼짐
}

// 영상 위 자막 끄기 (복습 화면에서 정답이 미리 보이지 않게)
// playerVars cc_load_policy: 0만으로는 YouTube 계정에서 "자막 항상 표시"를 켠 사람은 자막이 뜸 → 모듈을 직접 내림
export function hideCaptions(player: YTPlayer) {
  try {
    player.unloadModule?.("captions");
    player.unloadModule?.("cc");
  } catch {
    /* 지원 안 하는 플레이어면 무시 */
  }
}
interface YTEvent {
  target: YTPlayer;
  data: number;
}
interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      width: number;
      height: number;
      videoId: string;
      playerVars: Record<string, string | number>; // start · end(초)를 넣으면 구간 재생
      events: {
        onReady?: (e: YTEvent) => void;
        onStateChange?: (e: YTEvent) => void;
        onError?: (e: YTEvent) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: { ENDED: number };
}

// YouTube 스크립트가 window에 붙이는 것들 타입
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<YTNamespace> | null = null; // 불러오는 중이면 같은 Promise를 돌려줌 (스크립트 한 번만)

// API 스크립트를 한 번만 불러옴. 화면이 열릴 때 미리 불러 두면 ▶를 누르는 순간 바로 재생됨
// (누른 뒤에 불러오면 브라우저가 소리 나는 자동 재생으로 보고 막을 수 있음)
export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT); // 이미 불러옴
  if (!loading) {
    loading = new Promise<YTNamespace>((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        if (window.YT) resolve(window.YT);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.onerror = () => {
        loading = null; // 다음에 다시 시도할 수 있게
        reject(new Error("YouTube 플레이어를 불러오지 못했어요"));
      };
      document.head.append(s);
    });
  }
  return loading;
}

export const LOAD_FAILED = "플레이어를 불러오지 못했어요 · 인터넷 연결을 확인해 주세요";

// YouTube 오류 코드 → 안내 문구
export function playbackErrorMessage(code: number): string {
  switch (code) {
    case 101:
    case 150:
      return "영상 주인이 다른 사이트에서 재생하지 못하게 해 두었어요";
    case 100:
      return "삭제됐거나 비공개인 영상이에요";
    case 2:
      return "영상 주소가 올바르지 않아요";
    case 5:
      return "이 브라우저에서는 재생할 수 없는 영상이에요";
    default:
      return "이 영상은 재생할 수 없어요";
  }
}

// 영상 대표 썸네일 주소 (12/16: CardRow · ScenePlayer 덮개도 이 함수로 모음)
// 12/16: img.youtube.com → i.ytimg.com (유튜브의 이미지 전용 서버 · Data API가 주는 썸네일 주소와 같음)
//   img.youtube.com은 응답에 쿠키를 붙여서 Lighthouse 권장사항 "서드파티 쿠키 사용"에 걸림
// size: mqdefault 320×180 (목록 칸) · hqdefault 480×360 (큰 플레이어 덮개)
export function youtubeThumb(videoId: string, size: "mqdefault" | "hqdefault" = "mqdefault"): string {
  // return `https://img.youtube.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`; ← 12/16 주석
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${size}.jpg`;
}

// 앱에서 재생이 안 될 때 대신 열 YouTube 주소 (그 장면부터)
export function youtubeLink(videoId: string, startSeconds: number): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${Math.floor(startSeconds)}s`;
}