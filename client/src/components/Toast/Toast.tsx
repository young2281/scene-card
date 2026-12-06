// components/Toast/Toast.tsx — 화면 위쪽에 잠깐 뜨는 알림 (✕로 닫기)
// body에 바로 그림(createPortal): 부모 요소에 transform이 있어도 화면 기준 위치가 안 틀어지게
import { createPortal } from "react-dom";
import styles from "./Toast.module.css";

type Props = {
  text: string;
  onClose: () => void; // ✕ 버튼 (시간이 지나면 쓰는 쪽에서도 닫음)
};

export function Toast({ text, onClose }: Props) {
  return createPortal(
    <div className={styles.toast} role="status">
      <span className={styles.text}>{text}</span>
      <button type="button" className={styles.close} onClick={onClose} aria-label="알림 닫기">
        ✕
      </button>
    </div>,
    document.body,
  );
}
