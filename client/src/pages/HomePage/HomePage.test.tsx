// pages/HomePage/HomePage.test.tsx — 인기 덱 줄의 화면 밀림(CLS) (12/16)
// 문제: 받는 중에도 빈 가로 줄(HScroll)이 빈 틀 아래 그려져 있다가, 빈 틀이 사라지면 그 줄이 위로 밀려 올라감
//       → Lighthouse(웹) "Layout shift culprits" 1위 div._wrap (0.192)
// 고친 뒤: 받는 중엔 빈 틀만, 받은 뒤엔 그 자리에 진짜 줄만 → 같은 자리에서 바뀌어서 밀리지 않음
// 홈이 쓰는 데이터 훅만 가짜로 바꾸고, 화면(HomePage · HScroll · PublicDeckTile)은 실제 코드
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicDeckItem } from "../../features/decks/types";

// 인기 덱 요청 상태 (테스트마다 바꿈)
const publicDecks = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));

vi.mock("../../features/auth/useAuth", () => ({ useAuth: () => ({ session: null, loading: false }) })); // 로그아웃 상태
vi.mock("../../features/profile/hooks/useMyStats", () => ({ useMyStats: () => ({ data: undefined, isPending: false }) }));
vi.mock("../../features/cards/hooks/useCards", () => ({ useCards: () => ({ data: [], isPending: false }) }));
vi.mock("../../features/cards/hooks/useCopiedCardIds", () => ({ useCopiedCardIds: () => ({ data: undefined }) }));
vi.mock("../../features/decks/hooks/useDecks", () => ({
  useDecks: () => ({ data: undefined, isPending: false, isSuccess: false, isError: false }),
  usePublicDecks: () => publicDecks.state,
}));
vi.mock("../../features/explore/components/SceneGrid", () => ({ SceneGrid: () => null })); // 장면 피드는 이 테스트와 상관없음

import { HomePage } from "./HomePage";

// 화면에 쓰는 칸만 채운 가짜 공유 덱
const deck = (id: number): PublicDeckItem =>
  ({
    deck: { id, title: `덱 ${id}`, category: null, cardCount: 3, coverUrl: null },
    owner: null,
    saves: 0,
    weeklySaves: 0,
    sampleSentence: "",
    coverVideoId: `vid${id}`,
  }) as unknown as PublicDeckItem;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  // jsdom에 없는 브라우저 기능 → 아무 일도 안 하는 가짜 (HScroll이 잘린 쪽을 계산할 때 씀)
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = vi.fn().mockImplementation(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(cleanup);

describe("홈 · 이번 주 인기 덱 (화면 밀림)", () => {
  it("받는 중: 빈 틀만 있고, 비어 있는 진짜 줄은 그리지 않음", () => {
    publicDecks.state = { data: undefined, isPending: true, isSuccess: false, isError: false };
    render(<HomePage />, { wrapper });

    expect(screen.getByRole("status", { name: "이번 주 인기 덱 불러오는 중" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "이번 주 인기 덱" })).not.toBeInTheDocument(); // 고치기 전: 빈 줄이 여기 있었음
  });

  it("받은 뒤: 빈 틀은 사라지고 그 자리에 진짜 줄 (덱 2개)", () => {
    publicDecks.state = { data: [deck(1), deck(2)], isPending: false, isSuccess: true, isError: false };
    render(<HomePage />, { wrapper });

    expect(screen.queryByRole("status", { name: "이번 주 인기 덱 불러오는 중" })).not.toBeInTheDocument();
    const row = screen.getByRole("list", { name: "이번 주 인기 덱" });
    expect(row.querySelectorAll("[role='listitem']")).toHaveLength(2);
  });

  it("받았는데 덱이 없으면: 안내 문구만 (빈 줄 없음)", () => {
    publicDecks.state = { data: [], isPending: false, isSuccess: true, isError: false };
    render(<HomePage />, { wrapper });

    expect(screen.getByText("아직 공개된 덱이 없어요")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "이번 주 인기 덱" })).not.toBeInTheDocument();
  });
});
