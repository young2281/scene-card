// features/decks/hooks/useDeckMutations.ts — 바꾸기 (useMutation). 성공하면 덱 캐시를 새로 받음
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { copyPublicCard, createDeck, deleteDeck, removeDeckCover, saveDeck, setDeckCards, updateDeck, uploadDeckCover } from "../api";
import { deckKeys } from "../queryKeys";
import type { DeckPatch } from "../types";

function useDeckMutation<V, R>(mutationFn: (v: V) => Promise<R>) { // R: 서버가 돌려준 값 (createDeck이면 만든 덱)
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    // return: 다시 받기가 끝나야 뮤테이션이 끝남 → 그때까지 가운데 로딩
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: deckKeys.all }), // 내 덱
        qc.invalidateQueries({ queryKey: ["public-decks"] }), // 공개 여부 · 저장 수가 바뀔 수 있음
      ]),
    // 카드도 바뀌는 경우(덱 삭제 · 카드 넣기 · 저장)는 카드 캐시 무효화를 쓰는 페이지에서 (track으로 묶음)
  });
}
export const useCreateDeck = () => useDeckMutation(createDeck);
export const useUpdateDeck = () => useDeckMutation(({ id, patch }: { id: number; patch: DeckPatch }) => updateDeck(id, patch));
export const useDeleteDeck = () =>
  useDeckMutation(({ id, withCards }: { id: number; withCards?: boolean }) => deleteDeck(id, withCards)); // 카드도 지워질 수 있음 → 페이지에서 카드 캐시도
export const useSetDeckCards = () =>
  useDeckMutation(({ id, cardIds }: { id: number; cardIds: number[] }) => setDeckCards(id, cardIds)); // 덱 안 카드 목록도 바뀜 → 페이지에서 카드 캐시도
export const useSaveDeck = () => useDeckMutation(saveDeck); // 카드가 복사돼서 내 카드도 늘어남 → 페이지에서 카드 캐시도
export const useUploadDeckCover = () => useDeckMutation(({ id, file }: { id: number; file: File }) => uploadDeckCover(id, file));
export const useRemoveDeckCover = () => useDeckMutation(removeDeckCover);
// 로그아웃 상태에서 저장을 누르면: 요청 전에 페이지가 session을 보고 LoginPrompt 모달을 띄움
// 공유 덱 카드 한 장 복사 (덱에 넣으면 덱 cardCount가 바뀌어서 덱 캐시도 새로 받음) → 카드 캐시는 쓰는 페이지에서
export const useCopyPublicCard = () =>
  useDeckMutation(({ publicDeckId, cardId, deckId }: { publicDeckId: number; cardId: number; deckId?: number }) =>
    copyPublicCard(publicDeckId, cardId, deckId),
  );
