import react from "@vitejs/plugin-react";
// import { defineConfig } from 'vite'

// // https://vite.dev/config/
// export default defineConfig({
//   plugins: [react()],
// })

import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom", // 테스트에서 가짜 브라우저 사용
    setupFiles: "./src/setupTests.ts", // 테스트 전에 이 파일부터 실행 
  },
});


