// components/Modal/Modal.tsx — 공용 모달 틀 (제목 · 닫기). 데이터를 모름 → 어느 기능에서든 씀
// 안에 들어갈 내용 · 버튼은 쓰는 쪽이 children으로 넣음 (LoginPrompt는 로그인하기, CardEditor는 저장 폼)
// 닫히는 경우: ✕ 버튼 · 바깥 어두운 곳 클릭 · Esc 키
import { useEffect, type ReactNode } from "react";
import styles from "./Modal.module.css";

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

export function Modal({ title, onClose, children }: Props) {
  // Esc 키로 닫기. 모달이 사라지면 듣기 멈춤
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={styles.overlay} onClick={onClose}> {/* 바깥 어두운 곳 클릭 → 닫힘 */}
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()} // 모달 안쪽 클릭은 바깥으로 안 전해지게 (안 닫힘)
      >
        <header className={styles.head}>
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기">✕</button>
        </header>
        {children}
      </div>
    </div>
  );
}
