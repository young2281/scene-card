// 덱 주소 → controller 연결. 실제 주소 = /api/decks + 여기 경로

import express, { Router } from "express"; // express.raw를 쓰려고 express도 가져옴
import * as controller from "../controllers/decks.controller";
import { isAuthenticated } from "../middleware/auth.middleware";

const router = Router();

// -- 로그인 필요 없는 동작-- (누군지 몰라도 됨)
router.get("/public", controller.listPublicDecks);
router.get("/public/:id", controller.getPublicDeck);

// -- 로그인 필요 있는 동작-- (누군지 알아야 함)
// ⚠️ 이 줄 아래는 전부 로그인 필요. 공개 라우트는 반드시 이 줄 위에 추가
router.use(isAuthenticated);
router.get("/", controller.listMyDecks);
router.post("/", controller.createDeck);
// PATCH: 전부 대체가 아니라 보낸 칸만 일부 수정 (PUT은 전체를 이 값으로 교체)
router.patch("/:id", controller.updateDeck);
router.delete("/:id", controller.deleteDeck);
router.get("/:id/cards", controller.listDeckCards);
// PUT: 덱의 카드 목록 전체를 보낸 배열로 교체
router.put("/:id/cards", controller.setDeckCards);
router.post("/:id/save", controller.saveDeck);
// 공유 덱 카드 한 장 복사 (주소는 /public/…이지만 로그인 필요라 이 아래에 둠. 위 GET /public/:id와 메서드가 달라 안 겹침)
router.post("/public/:id/cards/:cardId/copy", controller.copyPublicCard);

// 표지 이미지: body가 JSON이 아니라 이미지 파일 자체(바이트)
// express.raw: Content-Type이 아래 셋 중 하나일 때만 body를 Buffer로 만들어 req.body에 넣음
//   2MB 넘으면 413 에러 → errorHandler가 그대로 응답
const imageBody = express.raw({
  type: ["image/jpeg", "image/png", "image/webp"],
  limit: "2mb",
});
// PUT: 표지를 이 이미지로 통째로 교체 (없으면 새로 만듦)
router.put("/:id/cover", imageBody, controller.uploadDeckCover);
router.delete("/:id/cover", controller.removeDeckCover);
export default router;
