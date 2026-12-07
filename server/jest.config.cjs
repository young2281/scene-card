// server/jest.config.cjs — 서버 테스트 설정 (12/8)
// tests/ 폴더의 *.test.ts만 돌림 · TypeScript는 ts-jest가 바로 실행 (빌드 없이)
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  transform: { "^.+\\.ts$": ["ts-jest", { tsconfig: { module: "commonjs", moduleResolution: "node", isolatedModules: true } }] },
};
