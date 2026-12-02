// src/routes/auth.routes.ts (맛집에서 복사)
// 로그인 "방법" 관련. 로그인 전에 부르는 주소라 isAuthenticated 없음 (파일 전체가 공개)
//  내 정보는 profiles.routes 파일에서 GET /api/profiles/me가 담당
// const router = ...가 아니라 function createAuthRouter()로 감쌌나?
//실제 서버: 두 방식 다 똑같이 동작
// 자동 테스트(맛집의 jest): function 방식이면 테스트마다 캐시가 새로 생겨서 결과가 안 섞임

import { Router } from "express";
import { createAuthProvidersReader } from "../services/auth-providers.service";
import asyncHandler from "../utils/asyncHandler";

export default function createAuthRouter() {
  const router = Router();
  const readProviders = createAuthProvidersReader();
  // 가입·로그인·갱신·로그아웃·비밀번호 변경은 브라우저 Supabase Auth SDK가 담당
  router.get(
    "/providers",
    asyncHandler(async (_req, res) => {
      res
        .set("Cache-Control", "no-store")
        .json({ data: await readProviders() });
    }),
  );
  return router;
}
