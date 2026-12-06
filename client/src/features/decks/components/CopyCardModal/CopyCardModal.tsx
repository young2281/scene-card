// features/decks/components/CopyCardModal/CopyCardModal.tsx — 공개 카드 한 장 담기 모달 "어느 덱에 담을까요?" (12/6)
// SharedDeckPage 안에 있던 걸 꺼냄 → 공유 덱 화면 · 홈 장면 둘러보기가 같이 씀
// 고르기: 내 덱 / 정리 안 된 카드 / 새 덱 만들고 담기
// 담은 뒤 "내 카드 다시 받기"는 cards 기능 캐시라 여기서 안 함 → 페이지가 afterCopy로 넘김 (기능끼리 import 안 하려고)
// 로그인한 상태에서만 띄울 것 (로그아웃이면 페이지가 로그인 안내를 먼저 띄움)
import { useState } from "react";
import { PlusIcon } from "../../../../components/Icons";
import { Modal } from "../../../../components/Modal";
import { ApiError } from "../../../../lib/apiClient";
import { track } from "../../../../lib/busy";
import { coverBackground } from "../../../../lib/cover";
import { useCopyPublicCard, useCreateDeck } from "../../hooks/useDeckMutations";
import { useDecks } from "../../hooks/useDecks";
import styles from "./CopyCardModal.module.css";

type Props = {
  publicDeckId: number; // 카드가 든 공개 덱 (서버 담기 주소에 필요)
  card: { id: number; original: string };
  placeholder?: string; // 새 덱 이름 칸 예시 (보통 공개 덱 이름)
  afterCopy?: () => Promise<unknown>; // 담은 뒤 할 일 (내 카드 다시 받기). 끝날 때까지 가운데 로딩
  onClose: () => void;
  onDone: (result: { copied: boolean; message: string }) => void; // copied: 담겼거나 이미 있음(409) → ✓로
};

export function CopyCardModal({ publicDeckId, card, placeholder, afterCopy, onClose, onDone }: Props) {
  const myDecks = useDecks();
  const copy = useCopyPublicCard();
  const createDeck = useCreateDeck();
  const [newDeckName, setNewDeckName] = useState<string | null>(null); // 새 덱 이름 입력 중 (null = 입력 칸 닫힘)
  const busy = copy.isPending || createDeck.isPending;

  // 담기: 고른 내 덱 맨 끝에 (deckId 없으면 정리 안 된 카드로)
  // 다 끝난 뒤에 모달을 닫음 (먼저 닫으면 이 컴포넌트가 사라진 채로 요청이 끝남). 그동안은 가운데 로딩이 덮음
  async function copyTo(deckId?: number, deckTitle?: string) {
    try {
      await copy.mutateAsync({ publicDeckId, cardId: card.id, deckId });
      await afterCopy?.();
      const name = deckTitle ?? myDecks.data?.find((d) => d.deck.id === deckId)?.deck.title; // 방금 만든 덱은 아직 목록에 없어서 이름을 받음
      onDone({ copied: true, message: name ? `‘${name}’에 담았어요` : "‘정리 안 된 카드’에 담았어요" });
    } catch (e) {
      const dup = e instanceof ApiError && e.status === 409; // 이미 있음 → ✓로
      onDone({ copied: dup, message: e instanceof Error ? e.message : "담지 못했어요" });
    }
    onClose();
  }

  const pick = (deckId?: number) => void track(() => copyTo(deckId));

  // 새 덱 만들기 → 만든 덱에 바로 담기
  function createAndCopy() {
    const title = newDeckName?.trim();
    if (!title) return;
    void track(async () => {
      try {
        const made = await createDeck.mutateAsync({ title });
        await copyTo(made.id, title);
      } catch (e) {
        onDone({ copied: false, message: e instanceof Error ? e.message : "덱을 만들지 못했어요" });
        onClose();
      }
    });
  }

  return (
    <Modal title="어느 덱에 담을까요?" onClose={onClose}>
      <div className={styles.pickList}>
        <p className={styles.pickQuote}>“{card.original}”</p>
        {(myDecks.data ?? []).map((d) => (
          <button key={d.deck.id} type="button" className={styles.pickRow} onClick={() => pick(d.deck.id)} disabled={busy}>
            <span className={styles.pickCover} style={{ background: coverBackground(d.deck.coverUrl, d.coverVideoId) }} />
            <span className={styles.pickName}>{d.deck.title}</span>
          </button>
        ))}
        <button type="button" className={styles.pickRow} onClick={() => pick()} disabled={busy}>
          <span className={`${styles.pickCover} ${styles.pickLoose}`}>＋</span> {/* 저장소 "정리 안 된 카드"와 같은 표시 */}
          <span className={styles.pickName}>정리 안 된 카드로</span>
        </button>
        {/* 새 덱 만들고 담기: 누르면 이름 칸이 열림 → Enter 또는 만들기 */}
        {newDeckName === null ? (
          <button type="button" className={styles.pickRow} onClick={() => setNewDeckName("")} disabled={busy}>
            <span className={`${styles.pickCover} ${styles.pickNew}`}>
              <PlusIcon size={16} />
            </span>
            <span className={styles.pickName}>새 덱 만들고 담기</span>
          </button>
        ) : (
          <form
            className={styles.newDeck}
            onSubmit={(e) => {
              e.preventDefault();
              createAndCopy();
            }}
          >
            <input
              className={styles.newDeckInput}
              autoFocus
              maxLength={100}
              placeholder={placeholder}
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              aria-label="새 덱 이름"
            />
            <button className={styles.newDeckBtn} disabled={!newDeckName.trim() || busy}>
              {createDeck.isPending ? "만드는 중…" : "만들기"}
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}
