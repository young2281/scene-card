import type { ErrorRequestHandler } from "express";
import HttpError from "../utils/httpError";

// errorHandler: 모든 에러가 마지막에 도착하는 곳 (인자 4개 = Express가 에러 처리용으로 인식)
// ✏️ 12/1: 500(예상 못 한 에러)은 원래 메시지를 응답에 안 담고 서버 로그에만 남김
//   이유: DB 구조 · 코드 경로 같은 내부 정보가 앱 사용자에게 보이지 않게
//   HttpError(400 · 401 · 403 · 404 · 409 · 503)는 우리가 직접 쓴 메시지라 그대로 보냄
const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  const error =
    err instanceof Error ? err : new Error("서버 오류가 발생했습니다.");
  const status =
    "statusCode" in error && typeof error.statusCode === "number"
      ? error.statusCode
      : 500;
  if (status >= 500 && status !== 503) console.error("[server error]", error); // 원인은 터미널에서 확인
  // ✏️ 12/7: HttpError = 우리가 직접 쓴 메시지라 502 · 504여도 그대로 보냄 (내부 정보 없음)
  //   예상 못 한 에러(그냥 Error)만 "서버 오류가 발생했습니다"로 가림
  const exposed = error instanceof HttpError || status < 500;
  const message = exposed ? error.message : "서버 오류가 발생했습니다.";
  res.status(status).json({
    success: false,
    message,
    error: { message },
  });
};
export default errorHandler;
