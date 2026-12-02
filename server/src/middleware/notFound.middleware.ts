import type { RequestHandler } from "express";

// notFound: 어느 라우트에도 안 걸린 요청 → 404
// ✏️ 12/1: 응답 모양을 errorHandler와 같게 맞춤 (앱은 에러를 한 가지 모양으로 읽으면 됨)
const notFound: RequestHandler = (_req, res) => {
  const message = "요청한 주소를 찾을 수 없습니다.";
  res.status(404).json({ success: false, message, error: { message } });
};

export default notFound;
