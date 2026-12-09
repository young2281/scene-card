// pages/LibraryPage/PublishDeckModal.tsx — 덱 공개 확인 모달 (12/9)
// 주제가 있든 없든 같은 모달. 저장해 둔 주제(initialTopic)만 미리 선택해 둠
// 주제 칩은 누르면 "선택만", [공개하기]를 눌러야 onPublish → 안내를 읽을 틈을 줌
// 서버는 모름: 실제 공개(updateDeck)는 LibraryPage가 onPublish에서 함
import { useState } from "react";
import { Modal, ModalActions } from "../../components/Modal";
import { CATEGORIES } from "../../lib/categories";
import styles from "./LibraryPage.module.css";

type Props = {
  initialTopic: string | null; // 덱에 저장된 주제 (없으면 null)
  busy: boolean; // 서버에 보내는 중
  onPublish: (topic: string) => void;
  onClose: () => void;
};

export function PublishDeckModal({ initialTopic, busy, onPublish, onClose }: Props) {
  const [topic, setTopic] = useState<string | null>(initialTopic || null); // "" (예전 덱)도 안 고른 것으로
  return (
    <Modal title="덱을 공개할까요?" onClose={onClose}>
      <div className={styles.form}>
        <p className={styles.warn}>덱 제목 · 카드 문장 · 내 이름이 보여요. 메모와 복습 기록은 나만 봐요.</p>
        <p className={styles.warn}>다른 사람이 저장한 카드는 비공개로 바꾸거나 덱을 지워도 그 사람에게 남아요.</p>
        <p className={styles.warn}>주제를 골라야 공개할 수 있어요.</p>
        <div className={styles.topics} role="group" aria-label="주제">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={topic === c.value}
              className={topic === c.value ? `${styles.chip} ${styles.chipOn}` : styles.chip} // 덱 편집 모달과 같은 선택 표시
              onClick={() => setTopic(c.value)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <ModalActions
          confirmLabel="공개하기"
          disabled={!topic}
          busy={busy}
          onCancel={onClose}
          onConfirm={() => topic && onPublish(topic)}
        />
      </div>
    </Modal>
  );
}
