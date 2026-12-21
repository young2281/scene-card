// e2e/tests/review-finish.spec.ts — 오늘 복습을 끝냈을 때 결과 화면이 유지되는지 (12/19)
// 발견한 버그: 마지막 카드를 평가하면 결과 화면("오늘 복습 끝!")이 가끔 "복습 완료" 화면으로 갑자기 바뀜
// 원인(Vitest로 재현): 평가 저장 → 오늘 복습 큐 캐시 무효화 → 큐를 다시 받음 → 빈 큐 → Session이 사라짐
// 이 테스트: 진짜 서버 · 진짜 DB(테스트 프로젝트)에서도 같은 일이 생기는지 확인
import { test, expect } from "./fixtures";

test("오늘 복습을 끝내면 결과 화면이 버튼을 누를 때까지 유지된다", async ({
  page,
  dueCard,
}) => {
  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible(); // fixture가 만든 카드 1장(dueCard)으로 시작
  expect(dueCard.id).toBeGreaterThan(0);

  const queueRefetched = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/cards/review") && r.request().method() === "GET",
  );

  await page.keyboard.press("3"); // 3 = 기억함 (ReviewPage 키보드 단축키)
  await page.getByRole("button", { name: /결과 보기/ }).click();
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible();

  await queueRefetched; // 큐를 다시 받는 것까지 끝난 뒤에도
  await expect(page.getByText("오늘 복습 끝!")).toBeVisible(); // 결과 화면이 그대로인지 (12/21 TodayReview 수정 전엔 여기서 실패)
  await expect(page).toHaveURL(/\/review$/);

  await page.getByRole("button", { name: "복습 현황으로" }).click(); // 눌렀을 때만
  await expect(page).toHaveURL("http://localhost:5174/"); // 홈으로 이동
});
