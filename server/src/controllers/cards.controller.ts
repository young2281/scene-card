// src/controllers/cards.controller.ts
// 역할: req에서 꺼내서 service에 넘기고, 결과를 res.json으로 보냄 (검사 · DB는 service)
//   req.auth!      = 로그인한 사람의 프로필 (복습 간격 설정 daysEasy 등이 들어 있음)
//   req.params.id  = 주소의 :id (문자열 → service의 numericId가 숫자 검사)
//   req.body       = 앱/익스텐션이 보낸 JSON (검사 전)

import asyncHandler from "../utils/asyncHandler";
import * as service from "../services/cards.service";

// ── 로그인 필요 (전부) ──
export const listMyCards = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { cards: await service.listMyCards(req.auth!.id) },
  });
});

export const listReviewQueue = asyncHandler(async (req, res) => {
  // req.auth 전체를 넘김: 하루 한도(dailyLimit)와 간격 설정(daysEasy 등)이 필요해서
  res.json({
    success: true,
    data: { cards: await service.listReviewQueue(req.auth!) },
  });
});

export const createCard = asyncHandler(async (req, res) => {
  const card = await service.createCard(req.auth!.id, req.body);
  res.status(201).json({ success: true, data: { card } }); // 201 = 새로 만들어짐
});

export const updateCard = asyncHandler(async (req, res) => {
  const card = await service.updateCard(req.auth!.id, req.params.id, req.body);
  res.json({ success: true, data: { card } });
});

export const deleteCard = asyncHandler(async (req, res) => {
  await service.deleteCard(req.auth!.id, req.params.id);
  res.json({ success: true, message: "카드를 삭제했습니다." });
});

export const reviewCard = asyncHandler(async (req, res) => {
  // { card, intervalDays, nextReviewAt } → 화면에 "N일 뒤 다시" 표시
  res.json({
    success: true,
    data: await service.reviewCard(req.auth!, req.params.id, req.body),
  });
});
