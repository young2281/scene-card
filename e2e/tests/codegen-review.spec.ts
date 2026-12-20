// e2e/tests/codegen-review.spec.ts — Codegen 녹화를 정리한 테스트 (12/19)
// 녹화: npm run seed → npm run codegen (로그인된 브라우저로 /review) → 반복 · 재생 · 평가 · 결과 보기 클릭
// 녹화 원본의 한계 (맨 아래 주석에 원본 보관)
//   1. 클릭만 기록되고 확인(assert)이 없음 → 버그가 있어도 그대로 따라 해서 "통과"
//      실제로 원본 마지막 줄이 "홈으로" = 결과 화면이 아니라 버그 화면("복습 완료")의 버튼 → 버그를 정상처럼 녹화함
//   2. 반복 재생은 "시간이 지나며 시작점으로 돌아오는 것"이라 클릭 녹화로는 확인 불가 → currentTime 값으로 확인하는 코드를 손으로 추가
//   3. div.nth(1) · "헷갈림 3일 뒤"처럼 화면 구조 · 날짜가 바뀌면 깨지는 locator → 의미 있는 이름만 남김
//   4. 이미 있던 카드를 평가해 버려서 두 번째 실행부턴 카드가 없음 → fixtures의 dueCard로 매번 새 카드
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

// 손으로 추가: 유튜브 iframe 안 video의 현재 재생 시간(초) — 반복 확인용 (아직 iframe · video가 없으면 0)
const currentTime = (page: Page) =>
  page
    .frameLocator('iframe[src*="youtube"]')
    .locator("video")
    .evaluate((v: HTMLVideoElement) => v.currentTime)
    .catch(() => 0);

test("녹화 정리: 구간 반복 → 평가 → 결과 화면이 버튼을 누를 때까지 유지", { tag: "@youtube" }, async ({ page, dueCard }) => {
  test.fail(); // 결과 화면 버그(ReviewPage) 수정 전까지 실패가 "정상". 고친 뒤 이 줄을 지운다
  expect(dueCard.id).toBeGreaterThan(0); // dueCard 구간: 10~13초

  await page.goto("/review"); // 원본: page.goto('http://localhost:5174/review') → baseURL 기준 상대 경로로
  await expect(page.getByText("1 / 1")).toBeVisible();

  const play = page.getByRole("button", { name: "장면 구간 재생" }); // 녹화에서 가져옴
  const loop = page.getByRole("button", { name: "구간 반복 재생" }); // 녹화에서 가져옴

  // ── 손으로 추가: 반복이 진짜 되는지 ──
  await loop.click();
  await expect(loop).toHaveAttribute("aria-pressed", "true"); // 반복 켜짐 (노란 버튼)
  await play.click();
  await expect.poll(() => currentTime(page), { timeout: 15_000 }).toBeGreaterThan(12.5); // 구간 끝(13초) 근처까지 갔다가
  await expect.poll(() => currentTime(page), { timeout: 10_000 }).toBeLessThan(11); // 다시 시작점(10초) 근처로 = 반복됨
  await expect(play).toBeHidden(); // 반복 중엔 썸네일 덮개가 없어야 함
  await loop.click(); // 반복 끄기
  await expect(loop).toHaveAttribute("aria-pressed", "false");

  // ── 녹화에서 가져옴 + 손으로 확인 추가 ──
  // 평가 저장 뒤 앱이 오늘 복습 큐를 다시 받는(GET) 순간 → 클릭 "전에" 기다리기 시작해야 놓치지 않음
  const queueRefetched = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/cards/review" && r.request().method() === "GET",
  );
  await page.getByRole("button", { name: /헷갈림/ }).click(); // 원본: '헷갈림 3일 뒤' → 날짜 부분은 바뀌어서 앞부분만
  await page.getByRole("button", { name: /결과 보기/ }).click();
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible();

  await queueRefetched;
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible(); // 원본 녹화에선 이 시점에 이미 "복습 완료" 화면이었음
  await page.getByRole("button", { name: "복습 현황으로" }).click(); // 원본: '홈으로' (버그 화면의 버튼)
  await expect(page).toHaveURL("/");
});

/* ── Codegen 녹화 원본 (12/19) ─────────────────────────────────────────
import { test, expect } from '@playwright/test';

test.use({
  storageState: '.auth/user.json'
});

test('test', async ({ page }) => {
  await page.goto('http://localhost:5174/review');
  await page.locator('div').nth(1).click();
  await page.getByRole('button', { name: '장면 구간 재생' }).click();
  await page.getByRole('button', { name: '장면 구간 재생' }).click();
  await page.getByRole('button', { name: '장면 구간 재생' }).click();
  await page.getByRole('button', { name: '구간 반복 재생' }).click();
  await page.getByRole('button', { name: '구간 반복 재생' }).click();
  await page.getByRole('button', { name: '장면 구간 재생' }).click();
  await page.getByRole('button', { name: '장면 구간 재생' }).click();
  await page.getByRole('button', { name: '구간 반복 재생' }).click();
  await page.getByRole('button', { name: '구간 반복 재생' }).click();
  await page.getByRole('button', { name: '구간 반복 재생' }).click();
  await page.getByRole('button', { name: '장면 구간 재생' }).click();
  await page.getByRole('button', { name: '헷갈림 3일 뒤' }).click();
  await page.getByRole('button', { name: '결과 보기' }).click();
  await page.getByRole('button', { name: '홈으로' }).click();
});
─────────────────────────────────────────────────────────────────────── */
