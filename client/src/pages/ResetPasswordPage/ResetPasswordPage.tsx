// pages/ResetPasswordPage/ResetPasswordPage.tsx — /reset-password. 메일 링크로 들어와 새 비밀번호를 정하는 폼
import { AuthCard } from "../../components/AuthCard";
import { ResetPasswordForm } from "../../features/auth/components/ResetPasswordForm/ResetPasswordForm";

export function ResetPasswordPage() {
  return (
    <AuthCard title="새 비밀번호">
      <ResetPasswordForm />
    </AuthCard>
  );
}
