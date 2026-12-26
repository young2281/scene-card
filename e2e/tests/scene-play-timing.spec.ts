// e2e/tests/scene-play-timing.spec.ts — 복습 화면 장면 플레이어 E2E (유튜브 ▶만 · 플레이어 재사용)
//   npm run test:timing (시간 기록 5회) · npm run test:play (동작)
// 1) 시간 기록 (합격 기준 없음): 숫자만 기록 → 여러 번 돌려 중앙값 비교
//    open_to_ready_ms : 페이지 열기 → 플레이어 준비 완료 (카드 목록 로딩 · 스크립트 · 플레이어 생성 · cue 포함)
//    click_to_play_ms : 유튜브 ▶ 클릭 → 영상이 실제로 흐르기 시작
//    준비 완료 = ScenePlayer 칸의 data-player-status가 "준비완료"가 된 시각 (50ms마다 확인 → ±50ms)
// 2) 동작: 노란 ▶ 없음 · 유튜브 ▶로 시작점 근처부터 재생 · 구간이 끝나면 멈추고 다시 ▶ → 다시 시작점부터
// @youtube: 진짜 유튜브라 CI에서는 빠짐
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const frame = (page: Page) => page.frameLocator('iframe[src*="youtube"]');
const video = (page: Page) => frame(page).locator("video");
// 유튜브 플레이어 가운데 큰 ▶ (cue된 상태에서 보임)
const ytPlayButton = (page: Page) => frame(page).getByRole("button", { name: "Play video", exact: true }); // 클래스 .ytp-large-play-button은 실제로 없어서 버튼 이름으로
const isPlaying = (page: Page) =>
  video(page)
    .evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0)
    .catch(() => false);
const currentTime = (page: Page) => video(page).evaluate((v: HTMLVideoElement) => v.currentTime);
const playerStatus = (page: Page) =>
  page.locator("[data-player-status]").first().getAttribute("data-player-status").catch(() => null);

test("재생까지 걸리는 시간 기록", { tag: "@youtube" }, async ({ page, dueCard }) => {
  const openAt = Date.now();
  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();
  expect(dueCard.id).toBeGreaterThan(0);

  await expect.poll(() => playerStatus(page), { timeout: 20_000, intervals: [50] }).toBe("준비완료");
  const readyAt = Date.now();

  const clickAt = Date.now();
  await ytPlayButton(page).click();
  await expect.poll(() => isPlaying(page), { timeout: 20_000, intervals: [50] }).toBe(true);
  const playingAt = Date.now();

  const result = {
    open_to_ready_ms: readyAt - openAt,
    click_to_play_ms: playingAt - clickAt,
    open_to_play_ms: playingAt - openAt,
  };
  console.log("[timing]", JSON.stringify(result));
  await test.info().attach("timing", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
});

test("유튜브 ▶만 있고, 시작점부터 재생 · 끝나면 다시 시작점에서 ▶", { tag: "@youtube" }, async ({ page, dueCard }) => {
  // dueCard 구간: 10초 ~ 13초 (fixtures.ts)
  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();
  expect(dueCard.id).toBeGreaterThan(0);
  await expect.poll(() => playerStatus(page), { timeout: 20_000 }).toBe("준비완료");

  await expect(page.getByRole("button", { name: "장면 구간 재생" })).toHaveCount(0); // 노란 ▶ 없음

  for (let round = 1; round <= 2; round++) {
    await test.step(`${round}번째 재생`, async () => {
      await ytPlayButton(page).click();
      await expect.poll(() => isPlaying(page), { timeout: 20_000 }).toBe(true);
      const t = await currentTime(page);
      expect(t).toBeGreaterThanOrEqual(9); // 시작점(10초) 근처부터
      expect(t).toBeLessThan(12.5);
      // 구간(3초)이 끝나면 멈추고, 시작점으로 cue돼서 유튜브 ▶가 다시 보임
      await expect.poll(() => isPlaying(page), { timeout: 15_000 }).toBe(false);
      await expect(ytPlayButton(page)).toBeVisible({ timeout: 10_000 });
    });
  }
});
