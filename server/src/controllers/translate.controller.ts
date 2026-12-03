// src/controllers/translate.controller.ts
// 역할: req.body를 service에 넘기고 결과를 { success, data }로 응답
import asyncHandler from "../utils/asyncHandler";
import * as service from "../services/translate.service";

export const translate = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.translate(req.body) }); // data = { translated, cached }
});
