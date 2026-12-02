// 카드 주소 → controller 연결. 실제 주소 = /api/cards + 여기 경로
// 카드는 전부 "내 카드"라 모든 라우트가 로그인 필요
//   (공유 덱의 카드 보기 · 체험 학습은 decks.routes의 GET /api/decks/public/:id 가 담당)
import { Router } from "express";
import * as controller from "../controllers/cards.controller";
import { isAuthenticated } from "../middleware/auth.middleware";

const router = Router();

// ⚠️ 이 줄 아래는 전부 로그인 필요
router.use(isAuthenticated);

router.get("/", controller.listMyCards); // 저장소: 내 카드 전부

// 대시보드 맨 위 ▶: 오늘 복습할 내 카드 (복습 우선순위 순, 하루 한도까지)
// ⚠️ "/review"는 "/:id"보다 위에. 아래에 두면 "review"를 카드 id로 읽음
router.get("/review", controller.listReviewQueue);

router.post("/", controller.createCard); // 익스텐션 "저장" 버튼

// PATCH: 보낸 칸만 일부 수정 (PUT은 카드 전체를 보낸 값으로 교체)
router.patch("/:id", controller.updateCard);
router.delete("/:id", controller.deleteCard);

// 복습 평가 저장 (모름=1 · 헷갈림=2 · 기억함=3) → 다음 복습일 계산
// 대시보드 ▶ 복습과 내 덱 안 ▶ 학습 둘 다 이걸로 저장
// (비로그인 · 남의 공유 덱 체험 학습은 이걸 안 부름 → 저장 안 됨)
router.post("/:id/review", controller.reviewCard);

export default router;
