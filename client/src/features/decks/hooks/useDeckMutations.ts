// features/decks/hooks/useDeckMutations.ts — 바꾸기 (useMutation). 성공하면 덱 캐시를 새로 받음
import { useMutation } from "@tanstack/react-query";
import { cardKeys } from "../../../lib/queryKeys";
import { copyPublicCard, createDeck, deleteDeck, removeDeckCover, saveDeck, setDeckCards, updateDeck, uploadDeckCover } from "../api";
import { deckKeys } from "../queryKeys";
import type { DeckPatch } from "../types";

// 12/21: 덱 캐시 무효화를 onSuccess에서 meta로 옮김 (정리는 lib/queryClient.ts의 syncCaches 한 곳에서)
//   alsoCards: 카드도 바뀌는 작업(덱 삭제 · 카드 넣기 · 저장 · 한 장 담기)이면 카드 캐시도 같이 → 페이지에서 따로 안 해도 됨
//   syncCaches가 다시 받기를 기다리므로 그때까지 뮤테이션이 안 끝남 → 가운데 로딩 유지 (전과 같음)
function useDeckMutation<V, R>(mutationFn: (v: V) => Promise<R>, { alsoCards = false } = {}) { // R: 서버가 돌려준 값 (createDeck이면 만든 덱)
  return useMutation({
    mutationFn,
    meta: {
      invalidates: [
        deckKeys.all, // 내 덱
        deckKeys.publicAll, // 공개 여부 · 저장 수가 바뀔 수 있음
        ...(alsoCards ? [cardKeys.all] : []), // 내 카드
      ],
    },
  });
}
export const useCreateDeck = () => useDeckMutation(createDeck);
export const useUpdateDeck = () => useDeckMutation(({ id, patch }: { id: number; patch: DeckPatch }) => updateDeck(id, patch));
export const useDeleteDeck = () =>
  useDeckMutation(({ id, withCards }: { id: number; withCards?: boolean }) => deleteDeck(id, withCards), { alsoCards: true }); // 카드도 지워질 수 있음
export const useSetDeckCards = () =>
  useDeckMutation(({ id, cardIds }: { id: number; cardIds: number[] }) => setDeckCards(id, cardIds), { alsoCards: true }); // 덱 안 카드 목록도 바뀜
export const useSaveDeck = () => useDeckMutation(saveDeck, { alsoCards: true }); // 카드가 복사돼서 내 카드도 늘어남
export const useUploadDeckCover = () => useDeckMutation(({ id, file }: { id: number; file: File }) => uploadDeckCover(id, file));
export const useRemoveDeckCover = () => useDeckMutation(removeDeckCover);
// 로그아웃 상태에서 저장을 누르면: 요청 전에 페이지가 session을 보고 LoginPrompt 모달을 띄움
// 공유 덱 카드 한 장 복사 (덱에 넣으면 덱 cardCount가 바뀌어서 덱 캐시도 새로 받음) · 내 카드가 늘어서 카드 캐시도
export const useCopyPublicCard = () =>
  useDeckMutation(
    ({ publicDeckId, cardId, deckId }: { publicDeckId: number; cardId: number; deckId?: number }) =>
      copyPublicCard(publicDeckId, cardId, deckId),
    { alsoCards: true },
  );
