// features/auth/components/LoginPrompt/LoginPrompt.tsx — 로그인이 필요한 동작을 눌렀을 때 띄우는 안내 모달
// "로그인"(12/8: 이전 "로그인하기")을 누르면 /login으로. 지금 주소를 Navigate state로 넘겨서 로그인 후 이 화면으로 돌아옴
import { useLocation, useNavigate } from "react-router";
import { Modal } from "../../../../components/Modal";

type Props = { message: string; onClose: () => void };

export function LoginPrompt({ message, onClose }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Modal title="로그인이 필요해요" onClose={onClose}>
      <p>{message}</p>
      <button onClick={() => navigate("/login", { state: { from: location.pathname } })}>로그인</button> {/* 로그인하기 ← 12/8 주석: 짧게 (Nav와 같은 이름) */}
      <button type="button" onClick={onClose}>닫기</button>
    </Modal>
  );
}
