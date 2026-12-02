import asyncHandler from "../utils/asyncHandler";
import * as service from "../services/profiles.service";

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.auth } });
});

// 프로필 화면 통계: 히트맵 · 연속 학습일 · 카드/덱 수 · 오늘 복습한 수/남은 수 (12/2 추가)
export const getMyStats = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { stats: await service.getMyStats(req.auth!) } });
});

export const updateMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: await service.updateMe(req.auth!.id, req.body) },
  });
});

export const deactivate = asyncHandler(async (req, res) => {
  await service.deactivateAccount(req.auth!.id);
  res.json({ success: true, message: "계정을 비활성화했습니다." });
});

// -- 관리자 전용 --

export const list = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: { users: await service.getAllUsers() } });
});
export const changeType = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: await service.changeUserType(req.params.userId, req.body) },
  });
});
