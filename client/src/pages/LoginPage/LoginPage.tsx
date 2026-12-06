// pages/LoginPage/LoginPage.tsx — /login. 로그인 폼을 가운데 카드에 띄움
import { AuthCard } from "../../components/AuthCard";
import { LoginForm } from "../../features/auth/components/LoginForm/LoginForm";

export function LoginPage() {
  return (
    <AuthCard title="로그인">
      <LoginForm />
    </AuthCard>
  );
}
