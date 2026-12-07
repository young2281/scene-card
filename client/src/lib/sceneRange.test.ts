// lib/sceneRange.test.ts — 저장한 구간(익스텐션에서 0.1초 단위로 자름)이 웹 플레이어에 그대로 넘어가는지 (12/8)
// 발견한 버그: 플레이어가 Math.floor(시작) · Math.ceil(끝)으로 정수만 넘겨서 최대 1초씩 넓게 재생됨
import { describe, expect, it } from "vitest";
import { toLoadArgs } from "./sceneRange";

describe("toLoadArgs: 저장한 구간 = 재생 구간", () => {
  // [시작, 끝]: 정수(어긋나면 안 됨) · .1 · .5 · .9 · 1초보다 짧은 구간
  const cases: [number, number][] = [
    [12, 15],
    [12.1, 15.1],
    [12.5, 15.5],
    [12.9, 15.9],
    [12.3, 12.9],
  ];

  it.each(cases)("%s ~ %s초를 소수 그대로 넘긴다", (s, e) => {
    const args = toLoadArgs("abc123", s, e);
    expect(args.startSeconds).toBe(s);
    expect(args.endSeconds).toBe(e);
  });

  it("영상 id도 그대로 넘긴다", () => {
    expect(toLoadArgs("abc123", 1, 2).videoId).toBe("abc123");
  });
});
