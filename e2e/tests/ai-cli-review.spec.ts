// playwright-cli 녹화(recording)로 만든 테스트 + 검증 단계 추가
// 확인: 오늘 복습을 끝낸 뒤 결과 화면("오늘 복습 끝!")이 "복습 현황으로"를 누를 때까지 유지되는지
import { test, expect } from "./fixtures";

test("결과 화면이 5초 뒤에도 유지된다 (CLI 녹화)", async ({ page, dueCard }) => {
  // test.fail(); ← 12/21 주석: 결과 화면 버그(TodayReview) 수정 → 이제 통과가 정상
  expect(dueCard.id).toBeGreaterThan(0);

  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();
  await page.screenshot({ path: "ai-cli-screenshots/pw-01-start.png" });

  // --- 녹화된 동작 ---
  await page.locator("body").press("3");
  await page.getByRole("button", { name: "결과 보기" }).click();
  // ------------------
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible();
  await page.screenshot({ path: "ai-cli-screenshots/pw-02-result.png" });

  await page.waitForTimeout(5000);
  await page.screenshot({ path: "ai-cli-screenshots/pw-03-after-5s.png" });
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible();

  await page.getByRole("button", { name: "복습 현황으로" }).click();
  await expect(page).toHaveURL("/");
});

// ── 사람이 리뷰한 뒤 고친 버전 (12/19) ─────────────────────────────────
// AI 버전의 문제: waitForTimeout(5000) = "그냥 5초 기다리기"
//   - 서버가 5초보다 늦게 큐를 다시 받으면 → 버그가 일어나기 전에 확인해서 통과해 버림 (버그를 놓침)
//   - 서버가 빠르면 → 매번 5초씩 낭비
// 고친 점: 버그가 생기는 "정확한 순간"(평가 저장 뒤 오늘 복습 큐를 다시 받는 GET 응답)을 기다림
//   + 대기는 클릭 "전에" 걸어 둬야 응답을 놓치지 않음 · 키보드는 page.keyboard로 (body 요소에 의존 X)
test("결과 화면이 큐를 다시 받은 뒤에도 유지된다 (CLI 녹화 · 리뷰 후 수정)", async ({ page, dueCard }) => {
  // test.fail(); ← 12/21 주석: 결과 화면 버그(TodayReview) 수정 → 이제 통과가 정상
  expect(dueCard.id).toBeGreaterThan(0);

  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();

  const queueRefetched = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/cards/review" && r.request().method() === "GET",
  ); // ← 바뀐 부분 ①: 시간 대신 "그 순간"을 기다릴 준비 (클릭 전에)

  await page.keyboard.press("3"); // ← 바뀐 부분 ②: page.locator("body").press("3") 대신
  await page.getByRole("button", { name: "결과 보기" }).click();
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible();

  await queueRefetched; // ← 바뀐 부분 ③: waitForTimeout(5000) 대신
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible();

  await page.getByRole("button", { name: "복습 현황으로" }).click();
  await expect(page).toHaveURL("/");
});
