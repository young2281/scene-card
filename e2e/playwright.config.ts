// e2e/playwright.config.ts — SceneCard E2E 설정 (12/19)
// 테스트할 때: 테스트 서버(4001) + 테스트 화면(5174)을 켜고, 테스트 Supabase 프로젝트(scenecard-test)에만 읽고 씀
// 운영(4000 · 5173 · 운영 DB)과 포트가 달라서 평소 개발 서버를 켜 둔 채로 돌려도 안 섞임
import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";

dotenv.config({ path: ".env.test" }); // e2e/.env.test → TEST_EMAIL · TEST_PASSWORD

export default defineConfig({
  testDir: "./tests",
  // 한 번에 하나씩: 모든 테스트가 같은 테스트 계정을 써서, 동시에 돌리면 서로 만든 카드가 섞임
  //   (예: 크롬 테스트가 만든 카드가 아이폰 테스트의 오늘 복습 큐에 같이 들어감 → "1 / 1"이 "1 / 2"로)
  workers: 1,
  retries: 1, // 실패하면 1번 더 → 그 재시도를 trace로 기록 (아래 trace)
  reporter: "html",

  use: {
    baseURL: "http://localhost:5174", // page.goto("/review") → http://localhost:5174/review
    trace: "on-first-retry",
  },

  // 테스트 전에 서버 2개를 켜고, 포트가 응답할 때까지 기다렸다가 시작
  // reuseExistingServer: 이미 켜져 있으면 그대로 씀 (4001 · 5174는 테스트 전용이라 안전)
  webServer: [
    { command: "DOTENV_CONFIG_PATH=.env.test npm run dev", cwd: "../server", port: 4001, reuseExistingServer: true },
    { command: "npx vite --mode test --port 5174 --strictPort", cwd: "../client", port: 5174, reuseExistingServer: true },
  ],

  // project = "어떤 브라우저로, 어떤 상태에서 돌릴지" 한 묶음
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ }, // 로그인만 하는 묶음 (먼저 실행)
    {
      name: "chrome",
      // channel: "chrome" = 진짜 크롬 (기본 Chromium은 유튜브 영상 코덱이 없어서 재생 테스트에 불리)
      use: { ...devices["Desktop Chrome"], channel: "chrome", storageState: ".auth/user.json" },
      dependencies: ["setup"], // setup이 끝나야 실행 → 시작할 때 이미 로그인된 상태
    },
    // 12/19: 이번 실습은 웹(PC 크롬)만 — 아이폰(WebKit)은 이 맥에서 브라우저가 30초 안에 안 켜져서(setting up "context" 타임아웃) 제외
    //   진짜 아이폰도 아니라(화면 크기 · 터치 · WebKit 흉내) 모바일 재생 버그 확인엔 한계가 있음 → 실제 폰으로 따로 확인
    // {
    //   name: "iphone",
    //   use: { ...devices["iPhone 15"], storageState: ".auth/user.json" },
    //   dependencies: ["setup"],
    // },
  ],
});
