// features/profile/components/RequireAdmin/RequireAdmin.tsx — router에서 RequireAuth 안쪽에 감싸면 관리자만 들어감
// 흐름: 내 프로필 받는 중이면 로딩 → 관리자 아니면 홈(/)으로 → 관리자면 안쪽 페이지
import { Navigate, Outlet } from "react-router";
import { useMe } from "../../hooks/useMe";
import { Loading } from "../../../../components/Loading";

export function RequireAdmin() {
  const { data: me, isPending } = useMe();
  if (isPending) return <Loading />;
  if (me?.userType !== "admin") return <Navigate to="/" replace />;
  return <Outlet />;
}
// ⚠️ 화면만 가림. 진짜로 막는 건 서버 requireAdmin
