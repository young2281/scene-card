// components/ScenePlayer/ScenePlayer.test.tsx — ScenePlayer(유튜브 ▶만 · 플레이어 재사용) 컴포넌트 테스트
// 유튜브 플레이어는 가짜: 만들어진 플레이어들을 모아 두고, 이벤트(onReady · onStateChange · onError)를 테스트가 직접 보냄
// 준비완료 = 유튜브가 cue를 끝냈다는 신호(onStateChange 5)가 온 뒤 → 테스트가 cued()로 직접 보냄
// 나머지(playerReducer · toLoadArgs · hideCaptions)는 실제 코드
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScenePlayer } from "./ScenePlayer";
import { LOAD_FAILED } from "../../lib/youtube";

type Events = {
  onReady?: (e: unknown) => void;
  onStateChange?: (e: unknown) => void;
  onError?: (e: unknown) => void;
};

const yt = vi.hoisted(() => {
  const state = {
    players: [] as FakePlayer[], // 만들어진 순서대로
    failNextLoad: false, // true면 다음 API 불러오기를 실패시킴
    loads: 0, // API 불러오기를 몇 번 했는지
  };
  class FakePlayer {
    events: Events;
    loadVideoById = vi.fn(); // 구간 불러와서 바로 재생
    cueVideoById = vi.fn(); // 구간만 준비 (재생 X)
    destroy = vi.fn();
    unloadModule = vi.fn(); // hideCaptions가 부름 (자막 끄기)
    playVideo = vi.fn();
    pauseVideo = vi.fn();
    mute = vi.fn();
    unMute = vi.fn();
    constructor(_el: HTMLElement, opts: { events: Events }) {
      this.events = opts.events;
      state.players.push(this);
    }
  }
  return { state, FakePlayer };
});
type FakePlayer = InstanceType<typeof yt.FakePlayer>;

vi.mock("../../lib/youtube", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/youtube")>();
  return {
    ...actual,
    loadYouTubeApi: () => {
      yt.state.loads += 1;
      if (yt.state.failNextLoad) {
        yt.state.failNextLoad = false;
        return Promise.reject(new Error("load failed"));
      }
      return Promise.resolve({ Player: yt.FakePlayer, PlayerState: { ENDED: 0 } });
    },
  };
});

const PLAYING = 1;
const ENDED = 0;
const CUED = 5; // cue 끝남 (구간 준비 완료)
const range = (videoId: string, start: number, end: number) => ({ videoId, startSeconds: start, endSeconds: end });

// 가짜 플레이어가 n개 만들어질 때까지 기다림
async function waitPlayers(n: number) {
  await waitFor(() => expect(yt.state.players).toHaveLength(n));
  return yt.state.players[n - 1];
}
const ready = (p: FakePlayer) => act(() => p.events.onReady?.({ target: p, data: -1 }));
const send = (p: FakePlayer, data: number) => act(() => p.events.onStateChange?.({ target: p, data }));
const cued = (p: FakePlayer) => send(p, CUED);
const status = () => document.querySelector("[data-player-status]")?.getAttribute("data-player-status");

beforeEach(() => {
  yt.state.players = [];
  yt.state.failNextLoad = false;
  yt.state.loads = 0;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("처음 화면에 뜰 때", () => {
  it("플레이어를 하나만 만들고, 준비 전엔 준비중", async () => {
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    await waitPlayers(1);
    expect(status()).toBe("준비중");
    expect(yt.state.players).toHaveLength(1);
  });

  it("onReady에서는 구간을 cue하고 자막만 끔 — cue가 끝나기 전이라 아직 준비중", async () => {
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    expect(p.cueVideoById).toHaveBeenCalledWith(range("abc", 12.1, 15.1));
    expect(p.unloadModule).toHaveBeenCalledWith("captions");
    expect(status()).toBe("준비중");
  });

  it("cue가 끝나면(5) 준비완료", async () => {
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    cued(p);
    expect(status()).toBe("준비완료");
  });

  it("노란 ▶(우리 재생 버튼)는 없음 — 재생은 유튜브 ▶로", async () => {
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    ready(await waitPlayers(1));
    expect(screen.queryByRole("button", { name: "장면 구간 재생" })).not.toBeInTheDocument();
  });
});

describe("플레이어 재사용", () => {
  it("구간이 바뀌면 부수지 않고 새 구간을 cue (플레이어는 계속 하나)", async () => {
    const { rerender } = render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);

    cued(p);

    rerender(<ScenePlayer videoId="xyz" start={3} end={6} />);
    expect(p.destroy).not.toHaveBeenCalled();
    expect(p.cueVideoById).toHaveBeenLastCalledWith(range("xyz", 3, 6));
    expect(yt.state.players).toHaveLength(1);
    expect(status()).toBe("준비중"); // 새 구간 cue가 끝나기 전
    cued(p);
    expect(status()).toBe("준비완료");
  });

  it("만드는 중에 구간이 바뀌면 또 만들지 않고, 준비될 때 마지막 구간으로 cue", async () => {
    const { rerender } = render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    rerender(<ScenePlayer videoId="xyz" start={3} end={6} />); // 아직 onReady 전
    const p = await waitPlayers(1);
    ready(p);

    expect(yt.state.loads).toBe(1);
    expect(yt.state.players).toHaveLength(1);
    expect(p.cueVideoById).toHaveBeenCalledTimes(1);
    expect(p.cueVideoById).toHaveBeenCalledWith(range("xyz", 3, 6));
  });

  it("화면에서 사라지면 플레이어를 부숨", async () => {
    const { unmount } = render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    unmount();
    expect(p.destroy).toHaveBeenCalled();
  });
});

describe("구간이 끝났을 때", () => {
  it("반복 꺼짐: 시작점으로 cue하고 onEnd 호출 (다시 재생 안 함)", async () => {
    const onEnd = vi.fn();
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} onEnd={onEnd} />);
    const p = await waitPlayers(1);
    ready(p);
    send(p, PLAYING);
    send(p, ENDED);

    expect(p.loadVideoById).not.toHaveBeenCalled();
    expect(p.cueVideoById).toHaveBeenCalledTimes(2); // 준비 1번 + 끝 1번
    expect(p.cueVideoById).toHaveBeenLastCalledWith(range("abc", 12.1, 15.1));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("끝 cue로 5가 또 와도 준비완료 그대로 (준비중으로 안 내려감)", async () => {
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    cued(p);
    send(p, PLAYING);
    send(p, ENDED);
    expect(status()).toBe("준비완료");
    cued(p); // 끝 cue가 끝남
    expect(status()).toBe("준비완료");
  });

  it("반복 켜짐: 같은 구간을 처음부터 다시 재생 (onEnd 안 부름)", async () => {
    const onEnd = vi.fn();
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} onEnd={onEnd} />);
    const p = await waitPlayers(1);
    ready(p);
    fireEvent.click(screen.getByRole("button", { name: "구간 반복 재생" }));
    send(p, PLAYING);
    send(p, ENDED);

    expect(p.loadVideoById).toHaveBeenCalledWith(range("abc", 12.1, 15.1));
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("카드가 바뀐 뒤 끝나면 새 카드의 구간으로 cue (옛 구간에 고정되지 않음)", async () => {
    const { rerender } = render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    rerender(<ScenePlayer videoId="xyz" start={3} end={6} />);
    send(p, PLAYING);
    send(p, ENDED);
    expect(p.cueVideoById).toHaveBeenLastCalledWith(range("xyz", 3, 6));
  });
});

describe("자막", () => {
  it("재생이 시작될 때마다 자막을 다시 끔", async () => {
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    p.unloadModule.mockClear();
    send(p, PLAYING);
    expect(p.unloadModule).toHaveBeenCalledWith("captions");
  });
});

describe("에러", () => {
  it("재생할 수 없는 영상이면 안내 문구, 다음 카드에서는 회복", async () => {
    const { rerender } = render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    act(() => p.events.onError?.({ target: p, data: 150 })); // 퍼가기 금지

    expect(screen.getByRole("alert")).toHaveTextContent("다른 사이트에서 재생하지 못하게");
    expect(status()).toBe("에러");

    rerender(<ScenePlayer videoId="xyz" start={3} end={6} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(p.cueVideoById).toHaveBeenLastCalledWith(range("xyz", 3, 6));
    expect(status()).toBe("준비중");
    cued(p);
    expect(status()).toBe("준비완료");
  });

  it("에러 상태에서 5가 와도 에러 그대로 (안내 문구 유지)", async () => {
    render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    const p = await waitPlayers(1);
    ready(p);
    act(() => p.events.onError?.({ target: p, data: 150 }));
    cued(p);
    expect(status()).toBe("에러");
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("API를 못 불러오면 안내 문구, 구간이 바뀌면 다시 만듦", async () => {
    yt.state.failNextLoad = true;
    const { rerender } = render(<ScenePlayer videoId="abc" start={12.1} end={15.1} />);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(LOAD_FAILED.split(" · ")[0]));
    expect(yt.state.players).toHaveLength(0);

    rerender(<ScenePlayer videoId="xyz" start={3} end={6} />);
    const p = await waitPlayers(1);
    expect(yt.state.loads).toBe(2);
    ready(p);
    expect(p.cueVideoById).toHaveBeenCalledWith(range("xyz", 3, 6));
    expect(status()).toBe("준비중");
    cued(p);
    expect(status()).toBe("준비완료");
  });
});

it("repeat={false}면 반복 버튼이 없음", async () => {
  render(<ScenePlayer videoId="abc" start={12.1} end={15.1} repeat={false} />);
  ready(await waitPlayers(1));
  expect(screen.queryByRole("button", { name: "구간 반복 재생" })).not.toBeInTheDocument();
});
