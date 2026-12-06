// pages/ForgotPasswordPage/ForgotPasswordPage.tsx — /forgot-password. 재설정 메일 보내는 폼
import { AuthCard } from "../../components/AuthCard";
import { ForgotPasswordForm } from "../../features/auth/components/ForgotPasswordForm/ForgotPasswordForm";

export function ForgotPasswordPage() {
  return (
    <AuthCard title="비밀번호 찾기">
      <ForgotPasswordForm />
    </AuthCard>
  );
}
