// e2e/tests/scene-play.spec.ts — 복습 화면에서 ▶(장면 구간 재생)를 여러 번 눌러도 영상이 제대로 보이며 재생되는지 (12/19)
// 발견한 버그: 가끔 ▶를 누르면 화면은 썸네일 그대로인데 소리만 남
// 의심 원인 (ScenePlayer.tsx · PC 경로):
//   play() → setPlaying(true)로 썸네일을 걷고 loadVideoById → 1.5초 안에 PLAYING 신호가 없으면 setPlaying(false)로 썸네일을 다시 덮음
//   그런데 이때 플레이어를 멈추지는 않음 → 영상이 늦게(1.5초 뒤) 시작하면 썸네일 덮개 뒤에서 소리만 남
//   (PLAYING이 와도 started만 true가 되고 playing은 false 그대로라 덮개가 안 걷힘)
// 그래서 "유튜브 문제"가 아니라 우리 코드 문제일 가능성이 큼 → 영상이 느리게 오는 상황을 일부러 만들어서 확인
//
// 지키려는 규칙 (불변 조건): 영상이 재생 중이면(소리가 나면) 썸네일 덮개가 없어야 함
// @youtube 태그: 실제 유튜브 영상을 불러와서 GitHub 서버(CI)에선 불안정할 수 있음 → CI는 --grep-invert @youtube 로 뺌
// PC 전용: 폰(터치 기기)은 우리 ▶ 없이 유튜브 ▶로 재생하는 다른 흐름이라 건너뜀
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

test.skip(({ isMobile }) => isMobile, "터치 기기는 유튜브 ▶로 재생하는 다른 흐름 (우리 ▶ 버튼 없음)");

// yt = 유튜브 iframe 안 · video = 실제 영상 요소
const video = (page: Page) => page.frameLocator('iframe[src*="youtube"]').locator("video");
// 소리가 나는 중 = 멈춰 있지 않고(paused false) 시간이 흘렀음
const isPlaying = (page: Page) =>
  video(page)
    .evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0)
    .catch(() => false); // 아직 iframe · video가 없으면 false
// 썸네일 덮개 위의 우리 ▶ 버튼 (덮개가 있을 때만 보임)
const playButton = (page: Page) => page.getByRole("button", { name: "장면 구간 재생" });

test("▶를 3번 연달아 눌러도 매번 영상이 보이며 재생된다", { tag: "@youtube" }, async ({ page, dueCard }) => {
  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();
  expect(dueCard.id).toBeGreaterThan(0);

  for (let round = 1; round <= 3; round++) {
    await test.step(`${round}번째 재생`, async () => {
      await playButton(page).click(); // 덮개를 걷고 재생
      await expect.poll(() => isPlaying(page), { timeout: 15_000 }).toBe(true); // 실제로 재생됨
      await expect(playButton(page)).toBeHidden(); // 재생 중엔 덮개가 없어야 함 (소리만 나는 상태 X)
      // 구간(3초)이 끝나면 덮개 + ▶가 다시 나타남 → 다음 바퀴
      await expect(playButton(page)).toBeVisible({ timeout: 10_000 });
      expect(await isPlaying(page)).toBe(false); // 덮개가 돌아오면 소리도 멈춰 있어야 함
    });
  }
});

test("영상이 늦게 와도(1.5초 넘게) 소리만 나는 상태가 되지 않는다", { tag: "@youtube" }, async ({ page, context, dueCard }) => {
  // 유튜브 영상 데이터(googlevideo.com) 요청마다 2.5초씩 늦게 보냄 → ScenePlayer의 1.5초 확인 타이머보다 늦게 재생 시작
  await context.route("**/*.googlevideo.com/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });

  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();
  expect(dueCard.id).toBeGreaterThan(0);

  await playButton(page).click();
  await expect.poll(() => isPlaying(page), { timeout: 20_000 }).toBe(true); // 늦게라도 재생은 시작됨
  await expect(playButton(page)).toBeHidden(); // ← 버그가 있으면 여기서 실패: 소리는 나는데 덮개가 그대로
});
