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

// 12/9: 본인 탈퇴는 즉시 삭제로 (관리자 정지는 아래 deactivate 그대로)
export const deleteMe = asyncHandler(async (req, res) => {
  await service.deleteAccount(req.auth!.id);
  res.json({ success: true, message: "계정과 모든 데이터를 삭제했습니다." });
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

// PUT /api/profiles/me/avatar
// 클라이언트: fetch(url, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
// req.body = 이미지 Buffer (routes의 express.raw가 만듦). 이미지가 아니면 service의 imageFile이 415
export const uploadAvatar = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: await service.uploadAvatar(req.auth!.id, req.body) },
  });
});

// DELETE /api/profiles/me/avatar → avatar = "" (사진 없음)
export const removeAvatar = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: await service.removeAvatar(req.auth!.id) },
  });
});
