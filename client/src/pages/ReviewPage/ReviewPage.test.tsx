// pages/ReviewPage/ReviewPage.test.tsx — 오늘 복습을 다 끝냈을 때 결과 화면에서 "나가기"를 누를 때까지 기다려 주는지 (12/19)
// 발견한 버그: 마지막 카드를 평가하고 나면 가끔 결과 화면("오늘 복습 끝!") 대신 "복습 완료" 화면으로 갑자기 바뀜
// 의심 원인: 평가 저장 성공 → 오늘 복습 큐 캐시 무효화 → TodayReview가 큐를 다시 받음 → 빈 배열
//           → `if (!queue.data.length) return <Empty …/>` 에 걸려서 Session(결과 화면 포함)이 통째로 사라짐
// "가끔"인 이유: 서버 응답이 "결과 보기" 클릭보다 먼저 오느냐 늦게 오느냐에 따라 순서가 달라짐 → 두 순서를 각각 테스트
//
// 가짜로 바꾸는 것: 서버 요청 함수(review/api)만 + 이 테스트와 상관없는 유튜브 플레이어 · 별 개수
// 진짜 코드로 두는 것: ReviewPage · useReviewQueue · useGradeCard · QueryClient 캐시 무효화 (버그가 생기는 경로 그대로)
// 12/21: 평가 뒤 큐 무효화가 페이지에서 useGradeCard의 meta로 옮겨감 → 앱의 진짜 queryClient(lib/queryClient.ts, syncCaches 포함)를 써야 같은 경로
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewCard } from "../../features/review/types";

// 서버 역할: 오늘 복습 큐 · 평가 저장 (테스트마다 동작을 바꿈)
const server = vi.hoisted(() => ({
  fetchReviewQueue: vi.fn(),
  gradeCard: vi.fn(),
}));
vi.mock("../../features/review/api", () => server);
vi.mock("../../components/ScenePlayer", () => ({ ScenePlayer: () => null })); // 유튜브 iframe은 jsdom에서 못 돌림 · 이 테스트와 무관
vi.mock("../../features/profile/hooks/useMyStats", () => ({ useMyStats: () => ({ data: { stars: 5 } }) })); // 결과 화면의 별 개수
vi.mock("../../lib/supabase", () => ({ supabase: { auth: { signOut: vi.fn() } } })); // queryClient가 401일 때만 씀

import { queryClient } from "../../lib/queryClient";
import { ReviewPage } from "./ReviewPage";

// 오늘 복습할 카드 1장 (화면에 쓰는 칸만)
const card: ReviewCard = {
  id: 1,
  videoId: "vid1",
  original: "Break a leg",
  translation: "행운을 빌어",
  memo: "",
  startSeconds: 10,
  endSeconds: 12,
  lastRating: null,
  nextDays: [1, 2, 4],
};

// /review 에서 시작 · "/" 로 나가면 HOME 글자가 보이게 (진짜로 나갔는지 확인용)
function renderReview() {
  queryClient.clear(); // 테스트마다 빈 캐시에서 시작
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/review"]}>
        <Routes>
          <Route path="/review" element={<ReviewPage />} />
          <Route path="/" element={<p>HOME</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const pressKey = (key: string) => fireEvent.keyDown(window, { key }); // ReviewPage는 window에서 키보드를 들음 (3 = 기억함)

beforeEach(() => {
  // 서버 상태: 처음엔 카드 1장 → 평가가 저장된 뒤엔 오늘 복습할 카드가 없음
  let graded = false;
  server.fetchReviewQueue.mockImplementation(async () => (graded ? [] : [card]));
  server.gradeCard.mockImplementation(async () => {
    graded = true;
    return { intervalDays: 4, nextReviewAt: "2026-12-23T00:00:00Z" };
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("오늘 복습 · 마지막 카드 뒤 결과 화면", () => {
  it("서버 저장이 먼저 끝나도: 결과 보기 → 결과 화면이 남아 있고, 버튼을 눌러야 나감", async () => {
    renderReview();
    await screen.findByText("1 / 1"); // 카드 1장으로 세션 시작

    pressKey("3"); // 기억함
    // 서버 저장 → 큐 다시 받기(2번째 호출)까지 끝날 때까지 기다림 = "응답이 클릭보다 먼저 온" 순서
    await waitFor(() => expect(server.fetchReviewQueue).toHaveBeenCalledTimes(2));

    fireEvent.click(await screen.findByRole("button", { name: /결과 보기/ }));
    expect(await screen.findByText("오늘 복습 끝!")).toBeInTheDocument();
    expect(screen.queryByText("HOME")).not.toBeInTheDocument(); // 아직 안 나감

    fireEvent.click(screen.getByRole("button", { name: "복습 현황으로" }));
    expect(await screen.findByText("HOME")).toBeInTheDocument(); // 눌렀을 때만 나감
  });

  it("서버 저장이 늦게 끝나도: 결과 화면을 보고 있는 중에 화면이 바뀌지 않음", async () => {
    // 평가 저장 응답을 손으로 늦게 보냄 (release를 부를 때까지 대기)
    let release!: () => void;
    server.gradeCard.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ intervalDays: 4, nextReviewAt: "2026-12-23T00:00:00Z" });
        }),
    );
    let graded = false;
    server.fetchReviewQueue.mockImplementation(async () => (graded ? [] : [card]));

    renderReview();
    await screen.findByText("1 / 1");

    pressKey("3"); // 기억함 (서버 응답 대기 중)
    fireEvent.click(await screen.findByRole("button", { name: /결과 보기/ }));
    expect(await screen.findByText("오늘 복습 끝!")).toBeInTheDocument(); // 결과 화면을 보고 있음

    // 이제 서버 응답이 도착 → 큐 무효화 → 큐 다시 받기 (빈 배열)
    graded = true;
    release();
    await waitFor(() => expect(server.fetchReviewQueue).toHaveBeenCalledTimes(2));

    expect(screen.getByText("오늘 복습 끝!")).toBeInTheDocument(); // 결과 화면 그대로
    expect(screen.getByRole("button", { name: "복습 현황으로" })).toBeInTheDocument();
    expect(screen.queryByText("HOME")).not.toBeInTheDocument();
  });
});
