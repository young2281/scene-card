// src/routes/profiles.routes.ts
// 역할: "주소 + 메서드" → 어느 controller 함수를 부를지 연결 (로직 없음, DB 접근은 service에서)
// 왜 주소("/me")가 필요?
//   - 클라이언트(브라우저의 React)와 서버는 서로 다른 프로그램이라,
//     클라이언트는 서버 함수를 이름으로 부를 수 없음 (controller.getMe를 import해서 호출 불가)
//   - 둘 사이에 오가는 건 HTTP 요청(메서드 + 주소 + 데이터)뿐
//       클라이언트: fetch("http://localhost:4000/api/profiles/me", { method: "GET", headers: { Authorization: ... } })
//       서버가 받는 것: "GET /api/profiles/me" 라는 글자
//   - 그래서 주소 = 클라이언트와 서버가 미리 약속한 "이름표"
//     이 파일 = 그 이름표 → 실제로 실행할 함수 를 잇는 연결표
//       router.get("/me", controller.getMe)
//                  ↑ 요청의 주소   ↑ 실행할 함수
//     주소가 없으면 서버는 들어온 요청을 어느 함수로 보낼지 알 수 없음
//   - 같은 주소라도 메서드가 다르면 다른 함수 (GET /me → getMe, PATCH /me → updateMe)
//   - 실제 주소 = app.ts의 app.use("/api/profiles", ...) + 여기 경로("/me") = /api/profiles/me
//   - 참고: 앱 "화면" 주소(localhost:5173/profile)는 클라이언트 React 라우터가 정하는 별개의 것
//     여기는 서버 "API" 주소(localhost:4000/api/...). 약속 목록 = 문서의 "만들 API 목록" 표

import express, { Router } from "express"; // express.raw(사진 업로드)를 쓰려고 express도 가져옴
import { isAuthenticated, requireAdmin } from "../middleware/auth.middleware";
import * as controller from "../controllers/profiles.controller";

const router = Router();

// 이 라우터의 모든 라우트에 isAuthenticated 적용 (이 줄 아래에 쓴 라우트 전부)
// → 이 파일은 전부 "내가 누구인지" 알아야 하는 기능이라 한 번에 걸어 둠
router.use(isAuthenticated);

// 회원가입, 로그인은 Supabase Auth 에서 처리함
// 프로필 생성도 서버가 안 함: 가입하면 DB 트리거(scenecard_handle_new_user)가 profiles 줄을 자동으로 만듦

// 내 프로필 확인 (클라이언트가 앱 시작할 때 "로그인 상태 + 내 정보" 확인용)
router.get("/me", controller.getMe);
// 내 통계 (프로필 화면 히트맵 · 연속 학습일 · 카드/덱 수, 12/2 추가)
router.get("/me/stats", controller.getMyStats);

// 내 프로필 수정 (이름 · 사진 · 학습 설정 중 보낸 칸만이라 patch)
//   PUT   = "전체를 이 값으로 교체" → 원래는 모든 칸을 다 보내야 함
//   PATCH = "보낸 칸만 수정"       → UpdateProfileInput이 Partial(전부 선택)이라 PATCH가 뜻에 맞음
//   클라이언트도 fetch(..., { method: "PATCH" })로 맞춰야 함
router.patch("/me", controller.updateMe);

// 내 프로필 사진: body가 JSON이 아니라 이미지 파일 자체(바이트). 덱 표지와 같은 방식
// express.raw: Content-Type이 아래 셋 중 하나일 때만 body를 Buffer로 만듦. 2MB 넘으면 413
const imageBody = express.raw({
  type: ["image/jpeg", "image/png", "image/webp"],
  limit: "2mb",
});
router.put("/me/avatar", imageBody, controller.uploadAvatar); // 사진 올리기 · 바꾸기
router.delete("/me/avatar", controller.removeAvatar); // 사진 지우기 (avatar = "")

// 내 계정 삭제 (탈퇴 = 계정 · 카드 · 덱 · 기록 · 사진 즉시 삭제) — 12/9
router.delete("/me", controller.deleteMe);
// router.delete("/me", controller.deactivate); ← 12/9 비활성화(데이터는 남김) → 즉시 삭제로 변경

// -- 관리자 전용 --
// requireAdmin은 req.auth.userType을 봄 → 위 router.use(isAuthenticated)가 먼저 req.auth를 채워 줘야 동작
// "/all"을 "/:userId/type"보다 위에 (Express는 위에서부터 맞는 주소를 찾음)
router.get("/all", requireAdmin, controller.list);
router.put("/:userId/type", requireAdmin, controller.changeType);

export default router;
