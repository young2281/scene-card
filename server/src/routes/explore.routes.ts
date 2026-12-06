// 장면 둘러보기 주소 → controller 연결. 실제 주소 = /api/explore + 여기 경로 (12/6)
// 로그인 선택: 손님도 보고, 로그인했으면 내 카드는 빠짐 (optionalViewer)
import { Router } from "express";
import * as controller from "../controllers/explore.controller";
import { optionalViewer } from "../middleware/auth.middleware";

const router = Router();

// GET /api/explore/scenes?seed=abc123&at=2026-12-06T10:00:00Z&category=movie&offset=12
router.get("/scenes", optionalViewer, controller.listScenes);

export default router;
