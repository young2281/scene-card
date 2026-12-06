// src/controllers/explore.controller.ts — 장면 둘러보기 (12/6)
// req.viewerId: optionalViewer가 채움 (로그인했으면 내 카드를 빼려고, 손님이면 없음)
import * as service from "../services/explore.service";
import asyncHandler from "../utils/asyncHandler";

export const listScenes = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.listScenes(req.query, req.viewerId) });
});
