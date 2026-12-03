// 번역 주소 → controller 연결. 실제 주소 = /api/translate + 여기 경로
// 로그인한 사람만: 아무나 부르면 Google 비용이 나가서
import { Router } from "express";
import * as controller from "../controllers/translate.controller";
import { isAuthenticated } from "../middleware/auth.middleware";

const router = Router();

router.use(isAuthenticated);

router.post("/", controller.translate); // 확장 사이드바: 자막 한 줄 해석

export default router;
