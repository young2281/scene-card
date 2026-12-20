// app/router.tsx — 주소 → 페이지 (= 서버 app.ts의 app.use("/api/cards", …) 목록)
// RequireAuth 안에 둔 주소는 로그인 필요 (= 서버 router.use(isAuthenticated))
import type { ComponentType } from "react";
import { createBrowserRouter } from "react-router";
import { AppLayout } from "./AppLayout";
import { RequireAuth } from "../features/auth/components/RequireAuth/RequireAuth";
import { HomePage } from "../pages/HomePage/HomePage";
import { RequireAdmin } from "../features/profile/components/RequireAdmin/RequireAdmin";
import { WordsGuest } from "../pages/WordsPage/WordsGuest";
import { LibraryGuest } from "../pages/LibraryPage/LibraryGuest";

// 12/16 코드 분할: 페이지 코드는 그 주소에 처음 들어갈 때 받아 옴 (첫 화면 JS 줄이기 · Lighthouse "안 쓰는 JS")
//   홈(첫 화면)과 로그아웃 안내 화면(LibraryGuest · WordsGuest)은 그대로 바로 불러옴
const page = (load: () => Promise<ComponentType>) => async () => ({ Component: await load() });

export const router = createBrowserRouter([
  // 로그인 · 가입은 Nav 없이 폼만 보여 줌 (AppLayout 밖)
  { path: "/login", lazy: page(() => import("../pages/LoginPage/LoginPage").then((m) => m.LoginPage)) },
  { path: "/signup", lazy: page(() => import("../pages/SignUpPage/SignUpPage").then((m) => m.SignUpPage)) }, // 가입 (로그인 X)
  { path: "/forgot-password", lazy: page(() => import("../pages/ForgotPasswordPage/ForgotPasswordPage").then((m) => m.ForgotPasswordPage)) }, // 재설정 메일 보내기
  { path: "/reset-password", lazy: page(() => import("../pages/ResetPasswordPage/ResetPasswordPage").then((m) => m.ResetPasswordPage)) }, // 메일 링크로 들어와 새 비밀번호 정하기
  { path: "/auth/callback", lazy: page(() => import("../pages/AuthCallbackPage/AuthCallbackPage").then((m) => m.AuthCallbackPage)) }, // 구글 · 네이버 로그인 뒤 돌아오는 곳
  { path: "/browse/:deckId/study", lazy: page(() => import("../pages/SharedStudyPage/SharedStudyPage").then((m) => m.SharedStudyPage)) }, // 공유 덱 미리 학습 (Nav 없이 · 로그인 X)
  {
    element: <RequireAuth />, // 처음 설정도 Nav 없이 (로그인은 필요)
    children: [
      { path: "/welcome", lazy: page(() => import("../pages/WelcomePage/WelcomePage").then((m) => m.WelcomePage)) },
      { path: "/review", lazy: page(() => import("../pages/ReviewPage/ReviewPage").then((m) => m.ReviewPage)) }, // 복습은 Nav 없이 카드에만 집중 (/review?deck=5 → 덱 학습)
    ],
  },
  {
    element: <AppLayout />, // Nav + <Outlet />. Nav에 넣을 데이터는 AppLayout이 모음
    children: [
      { path: "/", element: <HomePage /> }, // 홈 (로그인 X도 열림 → 인기 덱 · 추천 주제만. 처음 설정 확인은 HomePage가 함)
      { path: "/browse", lazy: page(() => import("../pages/BrowsePage/BrowsePage").then((m) => m.BrowsePage)) }, // 공유 덱 목록 (로그인 X)
      { path: "/browse/:deckId", lazy: page(() => import("../pages/SharedDeckPage/SharedDeckPage").then((m) => m.SharedDeckPage)) },
      { path: "/extension", lazy: page(() => import("../pages/ExtensionPage/ExtensionPage").then((m) => m.ExtensionPage)) }, // 익스텐션 설치 안내 (로그인 X, 12/7)
      { path: "/privacy", lazy: page(() => import("../pages/PrivacyPage/PrivacyPage").then((m) => m.PrivacyPage)) }, // 개인정보처리방침 (로그인 X, 스토어 제출용, 12/7)
      {
        element: <RequireAuth guest={<LibraryGuest />} />, // 내 저장소: 로그아웃이면 로그인 화면 대신 빈 저장소 + 로그인 버튼 (12/6)
        children: [{ path: "/library", lazy: page(() => import("../pages/LibraryPage/LibraryPage").then((m) => m.LibraryPage)) }],
      },
      {
        element: <RequireAuth guest={<WordsGuest />} />, // 단어장: 로그아웃이면 로그인 화면 대신 빈 단어장 + 로그인 버튼 (12/7)
        children: [{ path: "/words", lazy: page(() => import("../pages/WordsPage/WordsPage").then((m) => m.WordsPage)) }], // 형광펜으로 칠한 표현 모음
      },
      {
        element: <RequireAuth />, // 여기부터 로그인 필요 + 처음 설정 전이면 /welcome으로
        children: [
          { path: "/decks/:deckId", lazy: page(() => import("../pages/DeckPage/DeckPage").then((m) => m.DeckPage)) },
          { path: "/my/decks/:deckId", lazy: page(() => import("../pages/MyDeckPage/MyDeckPage").then((m) => m.MyDeckPage)) }, // 내 덱 상세 (공유 덱과 같은 화면, 12/6)
          { path: "/profile", lazy: page(() => import("../pages/ProfilePage/ProfilePage").then((m) => m.ProfilePage)) },
          {
            element: <RequireAdmin />, // 여기부터 관리자만
            children: [{ path: "/admin", lazy: page(() => import("../pages/AdminPage/AdminPage").then((m) => m.AdminPage)) }],
          },
        ],
      },
      { path: "*", lazy: page(() => import("../pages/NotFoundPage/NotFoundPage").then((m) => m.NotFoundPage)) },
    ],
  },
]);