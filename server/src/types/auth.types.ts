// src/types/auth.types.ts
// 로그인한 사람의 모양 + Express의 req에 auth 칸을 추가하는 선언.
// (맛집 서버는 여기에 변환 함수 profileResponse도 뒀지만,
//  SceneCard는 12/1 결정대로 변환 함수를 models/profile.model.ts에 둠)

import type { ProfileData } from "./profile.types";

// SceneCard에서 로그인한 사람 = 프로필 한 줄이라 모양이 같음 → 이름만 붙임
export type AppUser = ProfileData;

// Express의 Request에 auth 칸을 추가
// interface는 같은 이름으로 다시 쓰면 합쳐짐(선언 병합) → Express 원래 Request + auth
// isAuthenticated 미들웨어를 통과한 요청에만 값이 있음
declare global {
  namespace Express {
    interface Request {
      auth?: AppUser;
      viewerId?: string; // optionalViewer를 통과한 공개 요청: 로그인했으면 그 사람 id, 손님이면 없음 (12/6)
    }
  }
}
