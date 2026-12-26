import { describe, it, expect } from "vitest";
import { playerReducer } from "./playerReducer";
import type { PlayerState, PlayerAction } from "./playerReducer";

// 상태 3종류 · 신호 3종류를 하나씩 (에러는 테스트용 샘플 사유)
// 준비중 신호 = cue를 시작했거나(새 카드) 플레이어를 새로 만들기 시작함 · 준비완료 신호 = 유튜브가 cue를 끝냄(onStateChange 5)
const ALL_STATES: PlayerState[] = [
  { status: "준비중" },
  { status: "준비완료" },
  { status: "에러", message: "삭제된 영상" },
];

const ALL_SIGNALS: PlayerAction[] = [
  { type: "준비완료 신호" },
  { type: "에러 신호", message: "퍼가기 금지" },
  { type: "준비중 신호" },
];

// 에러 상태에서 빠져나가지 않는 신호 (준비중 신호만 빠져나감)
const STAY_IN_ERROR_SIGNALS = ALL_SIGNALS.filter(
  (s) => s.type === "준비완료 신호" || s.type === "에러 신호",
);

describe("준비완료 신호 (cue 끝남)", () => {
  it("준비중 + 준비완료 신호 → 준비완료", () => {
    const now: PlayerState = { status: "준비중" };
    const signal: PlayerAction = { type: "준비완료 신호" };
    expect(playerReducer(now, signal)).toEqual({ status: "준비완료" });
  });

  // 구간 끝 cue 때도 5가 와서 준비완료 신호가 또 옴 → 그대로
  it("준비완료 + 준비완료 신호 → 준비완료 그대로", () => {
    const now: PlayerState = { status: "준비완료" };
    const signal: PlayerAction = { type: "준비완료 신호" };
    expect(playerReducer(now, signal)).toEqual({ status: "준비완료" });
  });
});

// TODO : 원인이 다른 에러에 따라 에러 후 복구 신호를 받아 복구할 수 있는 경우도 나중에 케이스 추가
describe("어떤 상태든 에러 신호 → 에러 (사유는 새 신호의 것으로)", () => {
  it.each(ALL_STATES)("$status + 에러 신호 → 에러", (now) => {
    const reason = "퍼가기 금지";
    const signal: PlayerAction = { type: "에러 신호", message: reason };
    expect(playerReducer(now, signal)).toEqual({ status: "에러", message: reason });
  });
});

// 새 카드로 cue를 시작했을 때 · 플레이어를 새로 만들기 시작했을 때 둘 다 → cue가 끝날 때까지 준비중
describe("어떤 상태든 준비중 신호 → 준비중", () => {
  it.each(ALL_STATES)("$status + 준비중 신호 → 준비중", (now) => {
    const signal: PlayerAction = { type: "준비중 신호" };
    expect(playerReducer(now, signal)).toEqual({ status: "준비중" });
  });
});

describe("에러에서는 준비완료 · 에러 신호가 와도 에러", () => {
  it.each(STAY_IN_ERROR_SIGNALS)("에러 + $type → 에러", (signal) => {
    const now: PlayerState = { status: "에러", message: "삭제된 영상" };
    expect(playerReducer(now, signal).status).toBe("에러");
  });

  it("에러 + 준비완료 신호 → 사유도 그대로", () => {
    const now: PlayerState = { status: "에러", message: "삭제된 영상" };
    const signal: PlayerAction = { type: "준비완료 신호" };
    expect(playerReducer(now, signal)).toEqual(now);
  });
});
