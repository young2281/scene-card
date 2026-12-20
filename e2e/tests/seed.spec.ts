// e2e/tests/seed.spec.ts — Test Agents(Planner · Generator · Healer)가 출발점으로 쓰는 seed 테스트 (12/19)
// 에이전트는 이 테스트를 먼저 실행해서 "로그인됨 + 오늘 복습 카드 1장 + /review 화면" 상태를 만든 뒤 탐색 · 작성 · 수리를 함
// 일반 실행(npm test)에도 포함됨: 화면이 열리는지만 보는 가벼운 확인이라 그대로 둬도 됨
import { test, expect } from "./fixtures";

test("seed: 로그인한 사용자가 오늘 복습 카드 1장으로 /review를 연다", async ({ page, dueCard }) => {
  await page.goto("/review");
  await expect(page.getByText("1 / 1")).toBeVisible();
  expect(dueCard.id).toBeGreaterThan(0);
});
