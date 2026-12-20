// e2e/scripts/clean-cards.mjs — 테스트 계정의 E2E 카드 전부 삭제 (12/19)
// 실행: npm run clean   (실습 끝나고 정리할 때)
import { authHeaders, removeE2ECards } from "./api.mjs";

const removed = await removeE2ECards(authHeaders());
console.log(`E2E 카드 ${removed}장 삭제`);
