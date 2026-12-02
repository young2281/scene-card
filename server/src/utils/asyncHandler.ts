// asyncHandler: async controller 함수를 감싸는 포장 함수.
// 함수 안에서 던진 에러(throw)를 next(err)로 넘겨서 error.middleware가 응답하게 함.
// 쓰는 곳: controllers/*  예) export const get = asyncHandler(async (req, res) => { ... });

import type { NextFunction, Request, RequestHandler, Response } from "express";

export default function asyncHandler<
  Params = Record<string, string>,
  ResponseBody = unknown,
  RequestBody = unknown,
  Query = Request["query"],
>(
  handler: (
    req: Request<Params, ResponseBody, RequestBody, Query>,
    res: Response<ResponseBody>,
    next: NextFunction,
  ) => Promise<void>,
): RequestHandler<Params, ResponseBody, RequestBody, Query> {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
