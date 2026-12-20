// e2e/scripts/clean-demo.mjs — 데모 덱 · 카드 삭제 (12/19) · 실행: npm run clean:demo
import { authHeaders } from "./api.mjs";
import { removeDemo } from "./demo-common.mjs";

await removeDemo(authHeaders());
console.log("데모 정리 끝");
