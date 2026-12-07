// app/router.tsx — 주소 → 페이지 (= 서버 app.ts의 app.use("/api/cards", …) 목록)
// RequireAuth 안에 둔 주소는 로그인 필요 (= 서버 router.use(isAuthenticated))
import { createBrowserRouter } from "react-router";
import { AppLayout } from "./AppLayout";
import { RequireAuth } from "../features/auth/components/RequireAuth/RequireAuth";
import { HomePage } from "../pages/HomePage/HomePage";
import { LibraryPage } from "../pages/LibraryPage/LibraryPage";
import { DeckPage } from "../pages/DeckPage/DeckPage";
import { ReviewPage } from "../pages/ReviewPage/ReviewPage";
import { BrowsePage } from "../pages/BrowsePage/BrowsePage";
import { SharedDeckPage } from "../pages/SharedDeckPage/SharedDeckPage";
import { ProfilePage } from "../pages/ProfilePage/ProfilePage";
import { WelcomePage } from "../pages/WelcomePage/WelcomePage";
import { AdminPage } from "../pages/AdminPage/AdminPage";
import { RequireAdmin } from "../features/profile/components/RequireAdmin/RequireAdmin";
import { LoginPage } from "../pages/LoginPage/LoginPage";
import { SignUpPage } from "../pages/SignUpPage/SignUpPage";
import { ForgotPasswordPage } from "../pages/ForgotPasswordPage/ForgotPasswordPage";
import { ResetPasswordPage } from "../pages/ResetPasswordPage/ResetPasswordPage";
import { SharedStudyPage } from "../pages/SharedStudyPage/SharedStudyPage";
import { NotFoundPage } from "../pages/NotFoundPage/NotFoundPage";
import { AuthCallbackPage } from "../pages/AuthCallbackPage/AuthCallbackPage";
import { MyDeckPage } from "../pages/MyDeckPage/MyDeckPage";
import { WordsPage } from "../pages/WordsPage/WordsPage";
import { WordsGuest } from "../pages/WordsPage/WordsGuest";
import { LibraryGuest } from "../pages/LibraryPage/LibraryGuest";
import { ExtensionPage } from "../pages/ExtensionPage/ExtensionPage";
import { PrivacyPage } from "../pages/PrivacyPage/PrivacyPage";

export const router = createBrowserRouter([
  // 로그인 · 가입은 Nav 없이 폼만 보여 줌 (AppLayout 밖)
  { path: "/login", element: <LoginPage /> },
  { path: "/signup", element: <SignUpPage /> }, // 가입 (로그인 X)
  { path: "/forgot-password", element: <ForgotPasswordPage /> }, // 재설정 메일 보내기
  { path: "/reset-password", element: <ResetPasswordPage /> }, // 메일 링크로 들어와 새 비밀번호 정하기
  { path: "/auth/callback", element: <AuthCallbackPage /> }, // 구글 · 네이버 로그인 뒤 돌아오는 곳
  { path: "/browse/:deckId/study", element: <SharedStudyPage /> }, // 공유 덱 미리 학습 (Nav 없이 · 로그인 X)
  {
    element: <RequireAuth />, // 처음 설정도 Nav 없이 (로그인은 필요)
    children: [
      { path: "/welcome", element: <WelcomePage /> },
      { path: "/review", element: <ReviewPage /> }, // 복습은 Nav 없이 카드에만 집중 (/review?deck=5 → 덱 학습)
    ],
  },
  {
    element: <AppLayout />, // Nav + <Outlet />. Nav에 넣을 데이터는 AppLayout이 모음
    children: [
      { path: "/", element: <HomePage /> }, // 홈 (로그인 X도 열림 → 인기 덱 · 추천 주제만. 처음 설정 확인은 HomePage가 함)
      { path: "/browse", element: <BrowsePage /> }, // 공유 덱 목록 (로그인 X)
      { path: "/browse/:deckId", element: <SharedDeckPage /> },
      { path: "/extension", element: <ExtensionPage /> }, // 익스텐션 설치 안내 (로그인 X, 12/7)
      { path: "/privacy", element: <PrivacyPage /> }, // 개인정보처리방침 (로그인 X, 스토어 제출용, 12/7)
      {
        element: <RequireAuth guest={<LibraryGuest />} />, // 내 저장소: 로그아웃이면 로그인 화면 대신 빈 저장소 + 로그인 버튼 (12/6)
        children: [{ path: "/library", element: <LibraryPage /> }],
      },
      {
        element: <RequireAuth guest={<WordsGuest />} />, // 단어장: 로그아웃이면 로그인 화면 대신 빈 단어장 + 로그인 버튼 (12/7)
        children: [{ path: "/words", element: <WordsPage /> }], // 형광펜으로 칠한 표현 모음
      },
      {
        element: <RequireAuth />, // 여기부터 로그인 필요 + 처음 설정 전이면 /welcome으로
        children: [
          { path: "/decks/:deckId", element: <DeckPage /> },
          { path: "/my/decks/:deckId", element: <MyDeckPage /> }, // 내 덱 상세 (공유 덱과 같은 화면, 12/6)
          { path: "/profile", element: <ProfilePage /> },
          {
            element: <RequireAdmin />, // 여기부터 관리자만
            children: [{ path: "/admin", element: <AdminPage /> }],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);