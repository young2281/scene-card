// e2e/tests/scene-player.spec.ts — 복습 화면 장면 플레이어(유튜브 ▶만 · 플레이어 재사용) 시나리오 6개
//   npm run test:player
// 준비 완료 = data-player-status="준비완료" (cue 끝 = 유튜브 onStateChange 5)
// 재생 시작 = iframe 안 유튜브 큰 ▶("Play video" 버튼) · 멈춤 확인 = 유튜브 ▶가 다시 보임
// 재생 확인은 iframe 안 <video>의 paused · currentTime으로 함
// 이전 플레이어(노란 ▶ + 덮개)와 비교할 때 이 파일로 두 모드를 돌림 → 결과는 "ScenePlayer 개선 기록" 문서
// @youtube: 진짜 유튜브라 CI에서는 빠짐
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

test.skip(({ isMobile }) => isMobile, "터치 기기는 재생 흐름이 달라서 PC 크롬만");

type Range = { startSeconds?: number; endSeconds?: number };
const START = 10; // dueCard · brokenCard 구간 (fixtures.ts)
const END = 13;

// ── 화면 요소 ─────────────────────────────────────────
const iframes = (page: Page) => page.locator('iframe[src*="youtube"]');
// 카드가 바뀌는 순간 iframe이 잠깐 2개일 수 있어서 마지막(새로 생긴 쪽)을 씀
const ytFrame = (page: Page) => iframes(page).last().contentFrame();
// 유튜브 가운데 큰 ▶ (클래스 이름 .ytp-large-play-button은 실제로 없어서 화면에 보이는 버튼 이름으로 찾음 · 아래 조작 줄의 ▶와 구분하려고 exact)
const ytPlayButton = (page: Page) => ytFrame(page).getByRole("button", { name: "Play video", exact: true });
const loopButton = (page: Page) => page.getByRole("button", { name: "구간 반복 재생" });
const cardCounter = (page: Page, text: string) => page.getByText(text);

// ── iframe 안 <video> ─────────────────────────────────
// 살아 있는 유튜브 iframe 중 마지막 것 (없거나 화면 전환 중이면 null)
function liveYtFrame(page: Page) {
  return page
    .frames()
    .filter((f) => !f.isDetached() && f.url().includes("youtube.com/embed"))
    .at(-1);
}
async function videoState(page: Page) {
  const frame = liveYtFrame(page);
  if (!frame) return null;
  return frame
    .evaluate(() => {
      const v = document.querySelector("video");
      return v ? { paused: v.paused, t: v.currentTime } : null;
    })
    .catch(() => null);
}
// <video>를 직접 멈추거나 다시 재생 (유튜브 화면 클릭보다 확실함)
async function controlVideo(page: Page, action: "pause" | "play") {
  const frame = liveYtFrame(page);
  if (!frame) throw new Error("유튜브 iframe이 없음");
  await frame.evaluate(async (a) => {
    const v = document.querySelector("video");
    if (!v) throw new Error("video가 없음");
    if (a === "pause") v.pause();
    else await v.play(); // 막히면(자동 재생 정책) 여기서 에러 → 테스트 실패로 드러남
  }, action);
}

// ── 준비 · 재생 · 멈춤 ───────────────────────────────
// 준비 완료 = 플레이어 칸의 data-player-status가 "준비완료"
async function waitReady(page: Page) {
  const status = () =>
    page.locator("[data-player-status]").first().getAttribute("data-player-status").catch(() => null);
  await expect.poll(status, { timeout: 20_000, intervals: [50] }).toBe("준비완료");
}

async function clickPlay(page: Page) {
  await ytPlayButton(page).click();
}

// 구간 안에서 재생 중이 될 때까지 기다리고, 그때의 currentTime을 돌려줌
async function expectPlaying(page: Page, range: Range = { startSeconds: START, endSeconds: END }) {
  const s = range.startSeconds ?? START;
  const e = range.endSeconds ?? END;
  let t = -1;
  await expect
    .poll(
      async () => {
        const v = await videoState(page);
        if (!v || v.paused) return false;
        t = v.t;
        return v.t >= s - 0.5 && v.t <= e + 0.5;
      },
      { message: `${s}~${e}초 구간 안에서 재생 중이어야 함`, timeout: 20_000, intervals: [50] },
    )
    .toBe(true);
  return t;
}

// 구간이 끝나서 멈췄는지 (멈추면 시작점으로 cue돼서 유튜브 ▶가 다시 보임)
async function expectStopped(page: Page) {
  await expect
    .poll(async () => (await videoState(page))?.paused ?? false, { message: "구간 끝에서 멈춰야 함", timeout: 15_000 })
    .toBe(true);
  await expect(ytPlayButton(page)).toBeVisible({ timeout: 10_000 });
}

async function openReview(page: Page, counter: string) {
  await page.goto("/review");
  await expect(cardCounter(page, counter)).toBeVisible({ timeout: 15_000 }); // 카드 목록 응답이 느릴 때가 있어서 15초
}

// ── 시나리오 ─────────────────────────────────────────
test.describe("장면 플레이어", () => {
  test("1 반복을 켜면 구간을 2번 이상 돌고, 끄면 구간 끝에서 멈춘다", { tag: "@youtube" }, async ({ page, dueCard }) => {
    expect(dueCard.id).toBeGreaterThan(0);
    await openReview(page, "1 / 1");
    await waitReady(page);

    await clickPlay(page);
    await expectPlaying(page);
    await loopButton(page).click();
    await expect(loopButton(page)).toHaveAttribute("aria-pressed", "true");

    // 한 번의 poll 안에서 "끝점 근처 → 시작점 근처로 되돌아감"을 셈
    let nearEnd = false;
    let wraps = 0;
    await expect
      .poll(
        async () => {
          const v = await videoState(page);
          if (!v) return wraps;
          if (v.t >= END - 0.6) nearEnd = true;
          else if (nearEnd && v.t >= START - 0.5 && v.t <= START + 1.5) {
            wraps++;
            nearEnd = false;
          }
          return wraps;
        },
        { message: "끝점까지 갔다가 시작점으로 돌아가기를 2번 이상", timeout: 25_000, intervals: [150] },
      )
      .toBeGreaterThanOrEqual(2);

    await loopButton(page).click();
    await expect(loopButton(page)).toHaveAttribute("aria-pressed", "false");
    await expectStopped(page);
  });

  test("2 중간에 멈췄다가 다시 재생해도 구간 끝에서 멈춘다", { tag: "@youtube" }, async ({ page, dueCard }) => {
    expect(dueCard.id).toBeGreaterThan(0);
    await openReview(page, "1 / 1");
    await waitReady(page);

    await clickPlay(page);
    await expectPlaying(page);
    await expect.poll(async () => (await videoState(page))?.t ?? 0, { timeout: 10_000 }).toBeGreaterThanOrEqual(START + 0.8);

    await controlVideo(page, "pause");
    const paused = await videoState(page);
    expect(paused?.paused).toBe(true);
    // 옛 플레이어는 재생 시작 뒤 (구간 길이 + 3)초에 끝내는 안전장치가 있음 → 멈춤은 1초만 (총 6초 안에 끝나게)
    await page.waitForTimeout(1000);
    const stillPaused = await videoState(page);
    expect(stillPaused?.paused, "멈춘 동안 저절로 재생되면 안 됨").toBe(true);
    expect(Math.abs((stillPaused?.t ?? 0) - (paused?.t ?? 0))).toBeLessThan(0.3);

    await controlVideo(page, "play");
    await expectPlaying(page);
    await expectStopped(page);
  });

  test("3 재생 → 끝 → 재생을 3번 해도 매번 구간 안에서 재생된다", { tag: "@youtube" }, async ({ page, dueCard }) => {
    // 옛 플레이어는 ai-review.spec.ts 1-c에 기록된 버그(구간이 끝난 뒤 첫 클릭이 무시됨)로 실패할 수 있음 → 비교 대상이라 그대로 둠
    expect(dueCard.id).toBeGreaterThan(0);
    await openReview(page, "1 / 1");
    await waitReady(page);

    for (let round = 1; round <= 3; round++) {
      await test.step(`${round}번째 재생`, async () => {
        await clickPlay(page);
        await expectPlaying(page);
        await expectStopped(page);
      });
    }
    await expect(iframes(page)).toHaveCount(1); // 플레이어가 하나만 있어야 함
  });

  test("4 복습 화면을 나갔다가 다시 들어와도 다시 재생된다", { tag: "@youtube" }, async ({ page, dueCard }) => {
    expect(dueCard.id).toBeGreaterThan(0);
    await openReview(page, "1 / 1");
    await waitReady(page);

    await page.goto("/");
    await expect(page).toHaveURL("http://localhost:5174/");
    await openReview(page, "1 / 1");
    await waitReady(page);

    await expect(iframes(page)).toHaveCount(1); // 이전 화면의 플레이어가 남아 있으면 안 됨
    await clickPlay(page);
    await expectPlaying(page);
    await expectStopped(page);
  });

  test("5 다음 카드로 넘어가면 새 구간에서 재생된다 (시간 기록)", { tag: "@youtube" }, async ({ page, dueCards }) => {
    test.setTimeout(60_000); // 카드 2장을 한 테스트에서 돌려서 기본 30초로는 빠듯함
    // 카드 2장(같은 영상 · 10~13초, 20~23초). 어느 카드가 먼저 나올지는 서버 순서라 재생 위치로 판단
    await openReview(page, "1 / 2");
    await waitReady(page);

    await clickPlay(page);
    const t1 = await expectPlaying(page, {
      startSeconds: Math.min(...dueCards.map((c) => c.startSeconds ?? 0)),
      endSeconds: Math.max(...dueCards.map((c) => c.endSeconds ?? 0)),
    });
    const first = dueCards.find((c) => t1 >= (c.startSeconds ?? 0) - 0.5 && t1 <= (c.endSeconds ?? 0) + 0.5);
    expect(first, `첫 재생 위치 ${t1}초가 두 카드 구간 중 하나여야 함`).toBeTruthy();
    const second = dueCards.find((c) => c !== first)!;

    await page.getByRole("button", { name: /^기억함/ }).click(); // 평가 (키보드는 포커스가 iframe에 있으면 안 먹어서 버튼으로)
    const nextAt = Date.now();
    await page.getByRole("button", { name: /^다음/ }).click();
    await expect(cardCounter(page, "2 / 2")).toBeVisible();
    await waitReady(page);
    const readyAt = Date.now();

    const clickAt = Date.now();
    await clickPlay(page);
    await expectPlaying(page, second);
    const playingAt = Date.now();

    const result = {
      next_to_ready_ms: readyAt - nextAt, // "다음" 클릭 → 두 번째 카드 플레이어 준비 완료
      click_to_play_ms: playingAt - clickAt, // 두 번째 카드 ▶ 클릭 → 재생 시작
      iframes_after_next: await iframes(page).count(),
    };
    console.log("[timing:next]", JSON.stringify(result));
    await test.info().attach("timing-next", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  });

  test("6 재생할 수 없는 영상이면 에러 문구와 YouTube 링크를 보여 준다", { tag: "@youtube" }, async ({ page, brokenCard }) => {
    expect(brokenCard.id).toBeGreaterThan(0);
    await openReview(page, "1 / 1");

    const alert = page.getByRole("alert");
    // 유튜브가 에러를 플레이어를 만들 때 주는지, 재생을 시도할 때 주는지 확실치 않아서: 먼저 기다리고, 안 뜨면 ▶를 한 번 눌러 봄
    const shownEarly = await alert.waitFor({ state: "visible", timeout: 15_000 }).then(() => true, () => false);
    if (!shownEarly) {
      await ytPlayButton(page).click({ timeout: 3_000 }).catch(() => {});
    }
    await expect(alert).toBeVisible({ timeout: 15_000 });
    await expect(alert.getByRole("link", { name: "YouTube에서 열기" })).toHaveAttribute("href", /e2e_bad/);
    await expect(page.locator("[data-player-status]").first()).toHaveAttribute("data-player-status", "에러");
    await test.info().attach("error-text", { body: (await alert.textContent()) ?? "", contentType: "text/plain" });
  });
});
