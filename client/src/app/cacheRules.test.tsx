// app/cacheRules.test.tsx — 작업(뮤테이션)이 성공하면 어떤 캐시 칸이 정리되는지 (12/21)
// 왜 app/에: 여러 기능(cards · review · decks · phrases)의 훅을 한 파일에서 같이 확인하려고 (app은 기능을 엮는 층)
// 확인 방법: 진짜 queryClient(lib/queryClient.ts)를 그대로 쓰고, invalidateQueries · removeQueries 호출을 엿봄(spy)
//   → 훅 안 onSuccess에서 하든, meta를 보고 syncCaches가 하든 "결과적으로 그 칸이 정리됐나"만 봄
// 서버 요청(api)은 가짜로 바꿔서 항상 성공하게 함 (Supabase · Render 안 씀)
import { QueryClientProvider, type QueryKey } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ── 가짜 서버 (각 기능의 api 파일) ──
vi.mock("../lib/supabase", () => ({ supabase: { auth: { signOut: vi.fn() } } })); // queryClient가 401일 때 쓰는 것
vi.mock("../features/cards/api", () => ({
  deleteCard: vi.fn(async () => null),
  updateCard: vi.fn(async () => ({})),
}));
vi.mock("../features/review/api", () => ({
  gradeCard: vi.fn(async () => ({ intervalDays: 3 })),
}));
vi.mock("../features/decks/api", () => ({
  saveDeck: vi.fn(async () => ({ id: 1 })),
  copyPublicCard: vi.fn(async () => ({})),
  deleteDeck: vi.fn(async () => null),
  setDeckCards: vi.fn(async () => null),
}));
vi.mock("../features/phrases/api", () => ({
  deletePhrase: vi.fn(async () => null),
}));

import { queryClient } from "../lib/queryClient";
import { useDeleteCard } from "../features/cards/hooks/useDeleteCard";
import { useUpdateCard } from "../features/cards/hooks/useUpdateCard";
import { useGradeCard } from "../features/review/hooks/useGradeCard";
import { useCopyPublicCard, useDeleteDeck, useSaveDeck, useSetDeckCards } from "../features/decks/hooks/useDeckMutations";
import { useDeletePhrase } from "../features/phrases/hooks/usePhraseMutations";

// 캐시 칸 이름표 (글자로 적어 둠: 이름표가 바뀌면 이 테스트도 같이 고쳐야 한다는 신호)
const CARDS = ["cards"];
const DECKS = ["decks"];
const PUBLIC_DECKS = ["public-decks"];
const QUEUE = ["review", "queue"];
const STATS = ["profile", "stats"];
const PHRASES = ["phrases"];

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

let invalidated: QueryKey[] = []; // "낡았으니 다시 받아"로 표시된 칸
let removed: QueryKey[] = []; // 복사본을 버린 칸

beforeEach(() => {
  queryClient.clear();
  invalidated = [];
  removed = [];
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(async (filters) => {
    if (filters?.queryKey) invalidated.push(filters.queryKey);
  });
  vi.spyOn(queryClient, "removeQueries").mockImplementation((filters) => {
    if (filters?.queryKey) removed.push(filters.queryKey);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  queryClient.clear();
});

// 훅을 하나 띄우고, 작업을 한 번 성공시킴 (mutateAsync는 캐시 정리까지 끝나야 끝남)
async function runOnce<V>(useHook: () => { mutateAsync: (v: V) => Promise<unknown> }, vars: V) {
  const { result } = renderHook(useHook, { wrapper });
  await act(() => result.current.mutateAsync(vars));
}

describe("카드", () => {
  it("카드 삭제 → 카드는 다시 받고, 복습 큐 · 통계 · 단어장 복사본은 버림", async () => {
    await runOnce(useDeleteCard, 7);
    expect(invalidated).toContainEqual(CARDS);
    expect(removed).toEqual(expect.arrayContaining([QUEUE, STATS, PHRASES]));
  });

  it("카드 수정 → 카드 · 복습 큐 · 단어장 다시 받음 (복습 도중이라 버리지 않음)", async () => {
    await runOnce(useUpdateCard, { id: 7, patch: { memo: "메모" } });
    expect(invalidated).toEqual(expect.arrayContaining([CARDS, QUEUE, PHRASES]));
    expect(removed).not.toContainEqual(QUEUE);
  });
});

describe("복습", () => {
  it("평가 → 통계 · 카드 · 복습 큐 다시 받음", async () => {
    await runOnce(useGradeCard, { id: 7, rating: 3 as const });
    expect(invalidated).toEqual(expect.arrayContaining([STATS, CARDS, QUEUE]));
  });
});

describe("덱", () => {
  it("공유 덱 저장 → 내 덱 · 공유 덱 목록 · 카드(복사됨) 다시 받음", async () => {
    await runOnce(useSaveDeck, 1);
    expect(invalidated).toEqual(expect.arrayContaining([DECKS, PUBLIC_DECKS, CARDS]));
  });

  it("공유 덱 카드 한 장 담기 → 내 덱 · 카드 다시 받음", async () => {
    await runOnce(useCopyPublicCard, { publicDeckId: 1, cardId: 2 });
    expect(invalidated).toEqual(expect.arrayContaining([DECKS, CARDS]));
  });

  it("덱 삭제(카드 같이) → 내 덱 · 카드 다시 받음", async () => {
    await runOnce(useDeleteDeck, { id: 1, withCards: true });
    expect(invalidated).toEqual(expect.arrayContaining([DECKS, CARDS]));
  });

  it("덱 안 카드 바꾸기 → 내 덱 · 카드 다시 받음", async () => {
    await runOnce(useSetDeckCards, { id: 1, cardIds: [2, 3] });
    expect(invalidated).toEqual(expect.arrayContaining([DECKS, CARDS]));
  });
});

describe("단어장", () => {
  it("단어장에서 빼기 → 카드 다시 받음 (카드 문장의 형광펜도 지워짐)", async () => {
    await runOnce(useDeletePhrase, 5);
    expect(invalidated).toContainEqual(CARDS);
  });
});
