// 단어장(형광펜으로 칠한 표현) 주소 → controller. 실제 주소 = /api/phrases + 여기 경로 (12/7)
// 표현 저장은 카드 저장(POST /api/cards의 phrases)이 같이 해서 여기엔 없음
import { Router } from "express";
import * as controller from "../controllers/phrases.controller";
import { isAuthenticated } from "../middleware/auth.middleware";

const router = Router();
router.use(isAuthenticated); // 전부 로그인 필요 (내 표현만)

router.get("/", controller.listPhrases); // 단어장: 최근 칠한 순 + 장면
// ⚠️ "/meanings"는 "/:id"보다 위에 (아래에 두면 "meanings"를 id로 읽음)
router.post("/meanings", controller.fillMeanings); // 뜻 빈 표현들 → AI 한 번에 채우기
router.patch("/:id", controller.updatePhrase); // 뜻 직접 고치기
router.delete("/:id", controller.deletePhrase); // 단어장에서 빼기

export default router;
