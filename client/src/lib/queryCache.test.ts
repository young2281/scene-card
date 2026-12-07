// lib/queryCache.test.ts — 화면 캐시가 언제 다시 받고, 언제 사라지는지 (12/8)
// 실제 앱 설정(lib/queryClient.ts)을 그대로 씀: staleTime 30초 · gcTime 기본값(5분, 따로 안 정함)
// 가짜 시계(vi.useFakeTimers)로 시간을 넘김 → 10분도 1초 안에 확인
// "화면 열기" = 그 이름표를 보는 관찰자(QueryObserver)를 붙임, "화면 떠나기" = 관찰자를 뗌
import { QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// queryClient.ts가 불러오는 supabase는 진짜로 안 만들게 가짜로 (401일 때 로그아웃용이라 여기선 안 씀)
vi.mock("./supabase", () => ({ supabase: { auth: { signOut: vi.fn() } } }));
import { queryClient } from "./queryClient";

const KEY = ["review", "queue"]; // 복습 화면 이름표
const SEC = 1_000;
const MIN = 60 * SEC;

let fetchCount = 0; // 서버에 몇 번 요청했나
const fetchQueue = async () => {
  fetchCount += 1;
  return [`${fetchCount}번째로 받은 카드 목록`];
};

// 화면 열기 → 받기 끝날 때까지 기다림 → 떠나는 함수를 돌려줌
async function openScreen() {
  const observer = new QueryObserver(queryClient, { queryKey: KEY, queryFn: fetchQueue });
  const leave = observer.subscribe(() => {});
  await vi.advanceTimersByTimeAsync(0); // 요청(Promise)이 끝나게 한 틱
  return { observer, leave };
}

beforeEach(() => {
  vi.useFakeTimers();
  queryClient.clear(); // 테스트마다 빈 캐시에서 시작
  fetchCount = 0;
});
afterEach(() => {
  queryClient.clear();
  vi.useRealTimers();
});

describe("staleTime 30초: 다시 들어왔을 때 서버에서 새로 받나", () => {
  it.each([
    // [보여 줄 이름, 기대하는 요청 횟수, 넘길 시간]
    ["10초", 1, 10 * SEC],
    ["29초", 1, 29 * SEC], // 아직 신선 → 안 받음 (지운 카드가 그대로 보임)
    ["31초", 2, 31 * SEC], // 낡음 → 들어오면 다시 받음
    ["4분", 2, 4 * MIN],
  ])("떠난 뒤 %s 지나서 다시 열면 → 요청 횟수 %i번", async (_label, expected, ms) => {
    const first = await openScreen();
    first.leave(); // 홈으로 감
    await vi.advanceTimersByTimeAsync(ms);
    const again = await openScreen(); // 복습 화면 다시 열기
    expect(fetchCount).toBe(expected);
    again.leave();
  });

  it("31초 뒤 다시 열면: 옛 값이 먼저 보이고, 새로 받은 뒤 바뀜", async () => {
    const first = await openScreen();
    first.leave();
    await vi.advanceTimersByTimeAsync(31 * SEC);

    const observer = new QueryObserver(queryClient, { queryKey: KEY, queryFn: fetchQueue });
    const shownFirst = observer.getOptimisticResult(queryClient.defaultQueryOptions(observer.options)).data; // 화면이 처음 그릴 값
    const leave = observer.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(0);

    expect(shownFirst).toEqual(["1번째로 받은 카드 목록"]); // 옛 값 (복습은 이걸로 세션을 시작함)
    expect(observer.getCurrentResult().data).toEqual(["2번째로 받은 카드 목록"]); // 새 값
    leave();
  });
});

describe("gcTime 5분: 화면을 떠난 뒤 복사본이 남아 있나", () => {
  it.each([
    // [보여 줄 이름, 복사본이 있어야 하나, 넘길 시간]
    ["4분 59초", true, 4 * MIN + 59 * SEC], // 남아 있음 → 돌아오면 옛 값부터 보임
    ["5분 1초", false, 5 * MIN + 1 * SEC], // 사라짐 → 돌아오면 처음부터 새로 받음
    ["10분", false, 10 * MIN],
  ])("떠난 뒤 %s → 복사본 있음 = %s", async (_label, exists, ms) => {
    const { leave } = await openScreen();
    leave();
    await vi.advanceTimersByTimeAsync(ms);
    expect(queryClient.getQueryData(KEY) !== undefined).toBe(exists);
  });
});
