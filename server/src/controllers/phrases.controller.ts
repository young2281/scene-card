// src/controllers/phrases.controller.ts — 단어장 (12/7)
// 역할: req에서 꺼내서 service에 넘기고 res.json (검사 · DB는 service)
import asyncHandler from "../utils/asyncHandler";
import * as service from "../services/phrases.service";

export const listPhrases = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { phrases: await service.listPhrases(req.auth!.id) } });
});

export const fillMeanings = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { meanings: await service.fillMeanings(req.auth!.id, req.body) } });
});

export const updatePhrase = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { phrase: await service.updatePhrase(req.auth!.id, req.params.id, req.body) } });
});

export const deletePhrase = asyncHandler(async (req, res) => {
  await service.deletePhrase(req.auth!.id, req.params.id);
  res.json({ success: true, message: "단어장에서 뺐습니다." });
});
