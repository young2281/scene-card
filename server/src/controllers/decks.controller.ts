// src/controllers/decks.controller.ts
// 역할: req에서 꺼내서 service에 넘기고, 결과를 res.json으로 보냄 (검사 · DB는 service)
//   req.auth!.id   = 토큰 주인 (isAuthenticated를 통과한 라우트에서만 있음 → ! 로 "꼭 있음" 표시)
//   req.params.id  = 주소의 :id → 항상 문자열이라 숫자 검사는 service(numericId)
//   req.body       = 앱이 보낸 JSON (아직 검사 전 → service에서 검사)
//   req.query      = 주소 뒤 ?category=daily&q=hi

// 요청 흐름: app → router → controller → service
// 1. app.ts: /api/decks로 시작하는 요청을 decksRouter로 보냄
// 2. router: 메서드 + 나머지 주소로 어느 controller 함수인지 연결
// 3. controller(여기): req에서 값을 꺼내 service를 부르고, 결과를 res.json으로 보냄
// 4. service: 검사 → DB → 결과 return (문제가 있으면 throw)
//
// asyncHandler: controller 함수를 감싸서, 안에서 throw된 에러를 errorHandler로 넘김
//   → 그래서 controller에는 try/catch 없이 성공했을 때의 응답만 씀

import asyncHandler from "../utils/asyncHandler";
import * as service from "../services/decks.service";

// ── 로그인 필요 없음 (req.auth 안 씀) ──
export const listPublicDecks = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { decks: await service.listPublicDecks(req.query) },
  });
});
export const getPublicDeck = asyncHandler(async (req, res) => {
  // { deck, owner, cards }: 덱 안 ▶ 체험 학습도 이 cards로 진행
  res.json({ success: true, data: await service.getPublicDeck(req.params.id) });
});

// ── 로그인 필요 ──
export const listMyDecks = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { decks: await service.listMyDecks(req.auth!.id) },
  });
});
export const createDeck = asyncHandler(async (req, res) => {
  const deck = await service.createDeck(req.auth!.id, req.body);
  res.status(201).json({ success: true, data: { deck } }); // 201 = 새로 만들어짐
});
export const updateDeck = asyncHandler(async (req, res) => {
  const deck = await service.updateDeck(req.auth!.id, req.params.id, req.body);
  res.json({ success: true, data: { deck } });
});
export const deleteDeck = asyncHandler(async (req, res) => {
  // req.query: ?withCards=true 면 이 덱에만 있던 카드도 같이 삭제
  await service.deleteDeck(req.auth!.id, req.params.id, req.query);
  res.json({ success: true, message: "덱을 삭제했습니다." });
});
export const listDeckCards = asyncHandler(async (req, res) => {
  // 덱 안 ▶ 학습도 이 cards로 진행. 평가 저장은 cards.routes의 POST /api/cards/:id/review
  res.json({
    success: true,
    data: { cards: await service.listDeckCards(req.auth!.id, req.params.id) },
  });
});
export const setDeckCards = asyncHandler(async (req, res) => {
  const cards = await service.setDeckCards(
    req.auth!.id,
    req.params.id,
    req.body,
  );
  res.json({ success: true, data: { cards } });
});
export const saveDeck = asyncHandler(async (req, res) => {
  const deck = await service.saveDeck(req.auth!.id, req.params.id);
  res.status(201).json({ success: true, data: { deck } });
});

// POST /api/decks/public/:id/cards/:cardId/copy  body { deckId?: number }
// 공유 덱 카드 한 장을 내 카드로 복사 (deckId가 있으면 그 내 덱 맨 끝에)
export const copyPublicCard = asyncHandler(async (req, res) => {
  const card = await service.copyPublicCard(
    req.auth!.id,
    req.params.id,
    req.params.cardId,
    req.body,
  );
  res.status(201).json({ success: true, data: { card } });
});

// PUT /api/decks/:id/cover
// 클라이언트: fetch(url, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
// req.body = 이미지 Buffer (routes의 express.raw가 만듦). 이미지가 아니면 service의 imageFile이 415
export const uploadDeckCover = asyncHandler(async (req, res) => {
  const deck = await service.uploadDeckCover(req.auth!.id, req.params.id, req.body);
  res.json({ success: true, data: { deck } });
});

// DELETE /api/decks/:id/cover → 표지 지우기 (클라이언트는 다시 첫 카드 썸네일을 보여 줌)
export const removeDeckCover = asyncHandler(async (req, res) => {
  const deck = await service.removeDeckCover(req.auth!.id, req.params.id);
  res.json({ success: true, data: { deck } });
});
