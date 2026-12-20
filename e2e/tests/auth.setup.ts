// e2e/tests/auth.setup.ts — 테스트 계정으로 딱 한 번 로그인하고, 로그인 상태를 파일로 저장 (12/19)
// 다른 테스트들은 이 파일(.auth/user.json)을 storageState로 불러와서 로그인된 채로 시작함
import { test as setup, expect } from "@playwright/test";

setup("테스트 계정으로 로그인", async ({ page }) => {
  const email = process.env.TEST_EMAIL;
  const password = process.env.TEST_PASSWORD;
  if (!email || !password) throw new Error("e2e/.env.test에 TEST_EMAIL · TEST_PASSWORD를 넣어 주세요");

  await page.goto("/login");
  // LoginForm은 <label><span>이메일</span><input/></label> 구조 → 라벨 글자로 입력칸을 찾음
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(password);
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page).not.toHaveURL(/\/login/); // 로그인 성공 → 다른 페이지로 이동했는지
  await page.context().storageState({ path: ".auth/user.json" }); // 로그인 상태(localStorage의 토큰) 저장
});
