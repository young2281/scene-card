// components/Modal/ModalActions.tsx — 모달 아래 취소 · 확인 버튼 줄. Modal의 children 맨 끝에 넣어 씀
// 삭제처럼 되돌리기 어려운 동작은 tone="danger" (빨간 버튼)
import { Spinner } from "../Loading/Loading";
import styles from "./Modal.module.css";

type Props = {
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  tone?: "primary" | "danger";
  busy?: boolean; // 서버에 보내는 중이면 버튼을 막고 스피너를 보여 줌
  disabled?: boolean; // 12/9: 확인 버튼만 막기 (예: 공개 모달에서 주제를 안 골랐을 때)
};

export function ModalActions({ confirmLabel, onConfirm, onCancel, tone = "primary", busy = false, disabled = false }: Props) {
  return (
    <footer className={styles.actions}>
      <button type="button" className={styles.cancel} onClick={onCancel} disabled={busy}>
        취소
      </button>
      <button
        type="button"
        className={tone === "danger" ? `${styles.confirm} ${styles.danger}` : styles.confirm}
        onClick={onConfirm}
        disabled={busy || disabled} // ← 12/9 이전: disabled={busy}
        aria-busy={busy}
      >
        {busy ? (
          <>
            <Spinner /> 처리 중…
          </>
        ) : (
          confirmLabel
        )}
      </button>
    </footer>
  );
}
