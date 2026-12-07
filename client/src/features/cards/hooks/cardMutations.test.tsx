// features/cards/hooks/cardMutations.test.tsx — 데이터 일관성: 카드를 지운 뒤 "몇 분 뒤에" 복습을 열면 지운 카드가 보이나 (12/8)
// 흐름: 복습 화면 열기 → 떠나기(홈) → 내 저장소에서 카드 지우기 → N초/N분 뒤 복습 다시 열기
// 확인: 복습을 다시 열었을 때 "처음 보이는 목록"에 지운 카드가 없어야 함
//   (복습 Session은 처음 받은 목록으로 시작해서 끝까지 쥐고 감 → 처음 보이는 목록이 곧 그 세션의 카드)
// 고치기 전(12/8): 5분 안쪽은 지운 카드가 보여서 7개 중 5개 실패(빨강), 5분이 지나면 캐시가 사라져 통과
// 고친 뒤(12/8): 지우기 → meta.removes, 고치기 → meta.invalidates (lib/queryClient.ts syncCaches) → 전부 통과 기대
// 실제 앱 설정(lib/queryClient.ts: staleTime 30초 · gcTime 5분)과 실제 useDeleteCard 훅을 씀. 서버만 가짜
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 가짜 서버: 카드 1 · 2 · 3이 있고, 지우면 진짜로 빠지고 고치면 진짜로 바뀜
type ServerCard = { id: number; original: string };
let serverCards: ServerCard[] = [];
vi.mock("../api", () => ({
  deleteCard: vi.fn(async (id: number) => {
    serverCards = serverCards.filter((c) => c.id !== id);
    return null;
  }),
  updateCard: vi.fn(async (id: number, patch: { original?: string }) => {
    serverCards = serverCards.map((c) => (c.id === id ? { ...c, ...patch } : c));
    return serverCards.find((c) => c.id === id);
  }),
}));
vi.mock("../../../lib/supabase", () => ({ supabase: { auth: { signOut: vi.fn() } } }));

import { queryClient } from "../../../lib/queryClient";
import { useDeleteCard } from "./useDeleteCard";
import { useUpdateCard } from "./useUpdateCard";

const REVIEW = ["review", "queue"]; // 복습 화면 이름표
const fetchReview = async () => serverCards.map((c) => ({ ...c })); // 복습 목록 받기 = 서버의 지금 카드들
const ids = (list?: ServerCard[]) => (list ?? []).map((c) => c.id); // 목록 → 카드 번호들
const SEC = 1_000;
const MIN = 60 * SEC;

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;

// 복습 화면 열기 → 처음 보이는 목록과 "떠나기" 함수를 돌려줌
async function openReview() {
  const observer = new QueryObserver(queryClient, { queryKey: REVIEW, queryFn: fetchReview });
  const firstShown = observer.getOptimisticResult(queryClient.defaultQueryOptions(observer.options)).data; // 화면이 처음 그리는 목록 (캐시가 있으면 그 값)
  const leave = observer.subscribe(() => {});
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0); // 요청이 끝나게 한 틱
  });
  return { firstShown: firstShown ?? observer.getCurrentResult().data, leave };
}

beforeEach(() => {
  vi.useFakeTimers();
  queryClient.clear();
  serverCards = [1, 2, 3].map((id) => ({ id, original: `문장 ${id}` }));
});
afterEach(() => {
  queryClient.clear();
  vi.useRealTimers();
});

describe("카드 2를 지우고 N 뒤에 복습을 다시 열면, 지운 카드가 안 보여야 함", () => {
  it.each([
    ["10초", 10 * SEC],
    ["29초", 29 * SEC],
    ["31초", 31 * SEC],
    ["4분", 4 * MIN],
    ["4분 59초", 4 * MIN + 59 * SEC],
    ["5분 1초", 5 * MIN + 1 * SEC],
    ["10분", 10 * MIN],
  ])("%s 뒤", async (_label, ms) => {
    const before = await openReview(); // ① 복습 열기 (카드 1 · 2 · 3)
    expect(ids(before.firstShown)).toEqual([1, 2, 3]);
    before.leave(); // ② 홈으로 떠남

    const { result } = renderHook(() => useDeleteCard(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(2); // ③ 내 저장소에서 카드 2 지우기
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms); // ④ 시간 흐름
    });

    const after = await openReview(); // ⑤ 복습 다시 열기
    expect(ids(after.firstShown)).not.toContain(2); // 지운 카드 2가 없어야 함
    after.leave();
  });
});

describe("카드 2 문장을 고치고 N 뒤에 복습을 다시 열면, 고친 문장이 보여야 함", () => {
  it.each([
    ["10초", 10 * SEC],
    ["29초", 29 * SEC],
    ["4분", 4 * MIN],
  ])("%s 뒤", async (_label, ms) => {
    const before = await openReview(); // ① 복습 열기
    before.leave(); // ② 떠남

    const { result } = renderHook(() => useUpdateCard(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: 2, patch: { original: "고친 문장" } }); // ③ 내 저장소에서 카드 2 고치기
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms); // ④ 시간 흐름
    });

    const after = await openReview(); // ⑤ 복습 다시 열기
    expect(after.firstShown?.find((c) => c.id === 2)?.original).toBe("고친 문장");
    after.leave();
  });
});
