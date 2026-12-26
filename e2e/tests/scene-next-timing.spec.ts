// e2e/tests/scene-next-timing.spec.ts — 다음 카드로 넘어갈 때 걸리는 시간 기록
//   npm run test:next-timing (5회)
// 합격 기준 없음: 숫자만 기록 → --repeat-each로 여러 번 돌려 중앙값 비교
// 흐름: 카드 2장(dueCards) → 첫 카드는 재생하지 않고 바로 평가 → 다음 → 두 번째 카드 준비 → ▶ → 재생
// 재는 구간 (시각은 모두 ms)
//   open_to_cards_ms  : 페이지 열기 → 카드 번호 "1 / 2"가 보임 (카드 목록 API 응답 포함)
//   cards_to_ready_ms : "1 / 2" 보임 → 첫 카드 플레이어 준비 완료 (스크립트 · 플레이어 생성 · cue)
//   next_to_ready_ms  : "다음" 클릭 → 두 번째 카드 플레이어 준비 완료 (재사용 → cue만)
//   click_to_play_ms  : 두 번째 카드 ▶ 클릭 → 실제 재생 시작
// 준비 완료 = data-player-status가 "준비완료"로 바뀐 순간 (MutationObserver로 바뀐 시각을 페이지 안에서 기록)
//   → 카드가 바뀌어도 같은 요소라(재사용) "준비완료 → 준비중 → 준비완료"를 놓치지 않음
// 준비 시각을 먼저 첨부하고 ▶를 누름 → 재생에 실패해도 준비 시간은 리포트에 남음
// @youtube: 진짜 유튜브라 CI에서는 빠짐
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

test.skip(({ isMobile }) => isMobile, "PC 크롬만");

const iframes = (page: Page) => page.locator('iframe[src*="youtube"]');
const ytPlayButton = (page: Page) =>
  iframes(page).last().contentFrame().getByRole("button", { name: "Play video", exact: true });

// 살아 있는 유튜브 iframe 안 <video> 상태 (없으면 null)
async function videoState(page: Page) {
  const frame = page
    .frames()
    .filter((f) => !f.isDetached() && f.url().includes("youtube.com/embed"))
    .at(-1);
  if (!frame) return null;
  return frame
    .evaluate(() => {
      const v = document.querySelector("video");
      return v ? { paused: v.paused, t: v.currentTime } : null;
    })
    .catch(() => null);
}

type StatusLog = { s: string | null; t: number }[];

test("다음 카드로 넘어가는 시간 기록", { tag: "@youtube" }, async ({ page, dueCards }) => {
  test.setTimeout(60_000);
  const minStart = Math.min(...dueCards.map((c) => c.startSeconds ?? 0));
  const maxEnd = Math.max(...dueCards.map((c) => c.endSeconds ?? 0));

  // 상태가 바뀐 시각 기록 시작 (첫 카드 준비 완료를 본 뒤에 설치)
  const watchStatus = () =>
    page.evaluate(() => {
      const w = window as unknown as { __statusLog: StatusLog };
      w.__statusLog = [];
      const el = document.querySelector("[data-player-status]");
      if (!el) throw new Error("data-player-status 요소가 없음");
      new MutationObserver(() => w.__statusLog.push({ s: el.getAttribute("data-player-status"), t: Date.now() })).observe(el, {
        attributes: true,
        attributeFilter: ["data-player-status"],
      });
    });
  // after 이후에 "준비완료"가 된 시각 (아직이면 0)
  const newReadyAfter = (after: number) =>
    page.evaluate((a) => {
      const log = (window as unknown as { __statusLog?: StatusLog }).__statusLog ?? [];
      return log.find((e) => e.s === "준비완료" && e.t >= a)?.t ?? 0;
    }, after);
  const newStatus = () =>
    page.locator("[data-player-status]").first().getAttribute("data-player-status").catch(() => null);

  // ── 첫 카드 ──
  const openAt = Date.now();
  await page.goto("/review");
  await expect(page.getByText("1 / 2")).toBeVisible({ timeout: 15_000 });
  const cardsAt = Date.now();

  await expect.poll(newStatus, { timeout: 20_000, intervals: [50] }).toBe("준비완료");
  const firstReadyAt = Date.now();
  await watchStatus();

  // ── 다음 카드 ──
  await page.getByRole("button", { name: /^기억함/ }).click(); // 재생 없이 바로 평가
  const nextAt = Date.now();
  await page.getByRole("button", { name: /^다음/ }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();

  let secondReadyAt = 0;
  await expect
    .poll(async () => (secondReadyAt = await newReadyAfter(nextAt)), { timeout: 20_000, intervals: [50] })
    .toBeGreaterThan(0);

  const result: Record<string, number> = {
    open_to_cards_ms: cardsAt - openAt,
    cards_to_ready_ms: firstReadyAt - cardsAt,
    next_to_ready_ms: secondReadyAt - nextAt,
    iframes_after_next: await iframes(page).count(),
  };
  await test.info().attach("timing-next-ready", { body: JSON.stringify(result, null, 2), contentType: "application/json" });

  // ── 두 번째 카드 재생 ──
  const clickAt = Date.now();
  await ytPlayButton(page).click();
  await expect
    .poll(
      async () => {
        const v = await videoState(page);
        return !!v && !v.paused && v.t >= minStart - 0.5 && v.t <= maxEnd + 0.5;
      },
      { message: "두 번째 카드가 재생돼야 함", timeout: 20_000, intervals: [50] },
    )
    .toBe(true);
  result.click_to_play_ms = Date.now() - clickAt;

  console.log("[timing:next]", JSON.stringify(result));
  await test.info().attach("timing-next", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
});
