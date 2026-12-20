// e2e/tests/ai-review.spec.ts — specs/review.plan.md에서 만든 복습 화면 테스트 (시나리오 1-a·1-b·1-c·2-a·2-b·2-c·4)
// 기대 동작: "구간 반복 재생"은 토글이다 — 켜도 재생이 시작되지 않고, 이미 재생 중일 때 켜면 구간을 반복한다
// 장면 구간: 10s–13s · 카드 1장은 dueCard fixture가 만들고 정리함
// 재생 확인: 화면이 아니라 YouTube iframe 안 <video>의 paused / currentTime을 expect.poll로 읽음 (고정 대기 없음)
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const START = 10;
const END = 13;

// iframe 안 <video> 상태. iframe이 아직 없거나 video가 없으면 null
async function videoState(page: Page) {
  const frame = page.frames().find((f) => f.url().includes("youtube.com/embed"));
  if (!frame) return null;
  return frame
    .evaluate(() => {
      const v = document.querySelector("video");
      return v ? { paused: v.paused, t: v.currentTime } : null;
    })
    .catch(() => null); // 화면 전환 중 frame이 사라진 순간
}

const playBtn = (page: Page) => page.getByRole("button", { name: "장면 구간 재생" });
const loopBtn = (page: Page) => page.getByRole("button", { name: "구간 반복 재생" });
// 썸네일 + 재생 버튼 커버. CSS 모듈 해시 클래스라 접두어로 찾음 (숨김일 때는 DOM에서 사라짐)
const cover = (page: Page) => page.locator('[class*="_cover_"]');

// 재생 중: paused=false 이고 currentTime이 구간 안
async function expectPlaying(page: Page) {
  await expect
    .poll(async () => {
      const s = await videoState(page);
      return !!s && !s.paused && s.t >= START - 0.5 && s.t <= END + 0.5;
    }, { message: "video가 구간(10~13s) 안에서 재생 중이어야 함" })
    .toBe(true);
  await expect(cover(page)).toHaveCount(0);
}

// 첫 재생 (페이지를 연 직후 한 번): 플레이어 준비(onReady)보다 먼저 누르면 앱이 재생 대신 "구간 준비(cue)"로 끝남
//   → 별도 앱 버그(ScenePlayer: onReady의 cueVideoById가 대기 중이던 play()를 덮어씀). 여기서만 재시도해서 이 경합과 테스트를 분리함
//   ※ 1-c의 2·3번째 재생처럼 "준비된 뒤의 클릭"에는 재시도를 쓰지 않음 (그래야 버그가 가려지지 않음)
async function firstPlay(page: Page) {
  await expect(async () => {
    await playBtn(page).click();
    await expectPlaying(page);
  }).toPass({ timeout: 25_000 });
}

// 구간 끝: 멈춤 + ~13s + 커버 복귀
async function expectStoppedAtEnd(page: Page) {
  await expect
    .poll(async () => {
      const s = await videoState(page);
      return !!s && s.paused && s.t >= END - 0.3 && s.t <= END + 0.5;
    }, { message: "구간 끝(~13s)에서 멈춰야 함", timeout: 15_000 })
    .toBe(true);
  await expect(cover(page)).toBeVisible();
}

test.beforeEach(async ({ page, dueCard }) => {
  expect(dueCard.id).toBeGreaterThan(0);
  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();
  // YouTube 플레이어(iframe 안 <video>)가 준비되기 전에 누르면 재생 요청이 사라짐 → 준비될 때까지 기다림
  await expect.poll(() => videoState(page), { message: "YouTube <video>가 나타나야 함" }).not.toBeNull();
});

test.describe("장면 구간 재생", () => {
  test("1-a 재생 버튼을 누르면 구간 안에서 재생되고 커버가 사라진다", { tag: "@youtube" }, async ({ page }) => {
    await expect(cover(page)).toBeVisible();
    await firstPlay(page);
  });

  test("1-b 구간 끝(~13s)에서 멈추고 커버가 돌아온다", { tag: "@youtube" }, async ({ page }) => {
    await firstPlay(page);
    await expectStoppedAtEnd(page);
  });

  test("1-c 3번 연속 눌러도 매번 재생된다", { tag: "@youtube" }, async ({ page }) => {
    // 현재 앱 버그: 구간이 한 번 끝난 뒤 첫 클릭은 재생되지 않음(재생/무시가 교대). 고치면 이 줄을 지운다
    test.fail();

    await firstPlay(page); // 1번째 재생
    await expectStoppedAtEnd(page); // 끝날 때까지 기다린 뒤 다음 클릭
    for (let i = 2; i <= 3; i++) {
      await playBtn(page).click();
      await expectPlaying(page); // i번째 재생
      await expectStoppedAtEnd(page);
    }
  });
});

test.describe("구간 반복 재생", () => {
  test("2-a 반복 버튼은 토글이다 — 켜도 재생은 시작되지 않는다", async ({ page }) => {
    await expect(loopBtn(page)).toHaveAttribute("aria-pressed", "false");
    await loopBtn(page).click();
    await expect(loopBtn(page)).toHaveAttribute("aria-pressed", "true");
    await expect(cover(page)).toBeVisible(); // 재생 시작 안 함 (사람이 정한 기대 동작)
    await loopBtn(page).click();
    await expect(loopBtn(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("2-b 재생 중에 반복을 켜면 13s→10s를 2번 이상 돌고 커버는 숨김", { tag: "@youtube" }, async ({ page }) => {
    await firstPlay(page);
    await loopBtn(page).click();
    await expect(loopBtn(page)).toHaveAttribute("aria-pressed", "true");

    // 한 번의 poll 안에서 "13s 근처 → 10s 근처로 되돌아감"을 센다
    let nearEnd = false;
    let wraps = 0;
    let coverSeen = false;
    await expect
      .poll(
        async () => {
          if (await cover(page).count()) coverSeen = true;
          const s = await videoState(page);
          if (!s) return wraps;
          if (s.t >= END - 0.6) nearEnd = true;
          else if (nearEnd && s.t >= START - 0.5 && s.t <= START + 1.5) {
            wraps++;
            nearEnd = false;
          }
          return wraps;
        },
        { message: "13s까지 갔다가 10s로 돌아가기를 2번 이상", timeout: 25_000, intervals: [150] },
      )
      .toBeGreaterThanOrEqual(2);
    expect(coverSeen, "반복 중 커버가 다시 나타나면 안 됨").toBe(false);
  });

  test("2-c 반복을 끄면 구간 끝에서 멈추고 커버가 돌아온다", { tag: "@youtube" }, async ({ page }) => {
    await firstPlay(page);
    await loopBtn(page).click(); // on
    await expect(loopBtn(page)).toHaveAttribute("aria-pressed", "true");
    await loopBtn(page).click(); // off
    await expect(loopBtn(page)).toHaveAttribute("aria-pressed", "false");
    await expectStoppedAtEnd(page);
  });
});

test.describe("마지막 카드 뒤 결과 화면", () => {
  test("4 오늘 복습 끝! 화면은 '복습 현황으로'를 누를 때까지 유지된다", async ({ page }) => {
    // 현재 앱 버그: 평가 저장 뒤 큐를 다시 받으면 결과 화면이 "복습 완료"로 바뀜 (review-finish.spec.ts와 같은 원인). 고치면 이 줄을 지운다
    test.fail();

    const queueRefetched = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/cards/review" && r.request().method() === "GET",
    );
    await page.keyboard.press("3"); // 기억함
    await page.getByRole("button", { name: /결과 보기/ }).click();
    await expect(page.getByText("오늘 복습 끝!")).toBeVisible();

    await queueRefetched;
    await expect(page.getByText("오늘 복습 끝!")).toBeVisible(); // 큐 재요청 뒤에도 그대로
    await expect(page).toHaveURL(/\/review$/);

    await page.getByRole("button", { name: "복습 현황으로" }).click();
    await expect(page).toHaveURL("/");
  });
});
