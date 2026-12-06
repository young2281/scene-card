// RequireAuth — router에서 감싸면 그 안 페이지는 로그인 필요 (= 서버 isAuthenticated 미들웨어)
// loading 중엔 기다림 → 끝나면 로그인 없으면 /login으로. 가려던 주소는 Navigate state로 넘겨서 로그인 후 그 주소로 돌아옴
// 로그인했어도 처음 설정(onboarded) 전이면 /welcome으로 보냄. 이메일 가입 · 메일 인증 뒤 로그인 · 소셜 로그인 모두 여기서 걸러짐
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../../useAuth";
import { isOnboarded } from "../../onboarding";
import { Loading } from "../../../../components/Loading";

export function RequireAuth() {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!isOnboarded(session) && location.pathname !== "/welcome") return <Navigate to="/welcome" replace />; // /welcome 자신은 빼야 안 돌고 돎
  return <Outlet />;
}
