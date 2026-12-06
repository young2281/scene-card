// pages/SignUpPage/SignUpPage.tsx — /signup. 가입 폼을 가운데 카드에 띄움 (로그인 없이 들어옴)
import { AuthCard } from "../../components/AuthCard";
import { SignUpForm } from "../../features/auth/components/SignUpForm/SignUpForm";

export function SignUpPage() {
  return (
    <AuthCard title="회원가입">
      <SignUpForm />
    </AuthCard>
  );
}
