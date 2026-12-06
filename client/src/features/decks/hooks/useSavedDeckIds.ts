// features/decks/hooks/useSavedDeckIds.ts — 공유 덱 중 "이미 저장한" 덱 id 모음 (둘러보기 · 공유 덱 상세에서 씀)
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchMyDecks } from "../api";
import { deckKeys } from "../queryKeys";

// 내 덱 중 저장해 온 덱은 sourceDeckId에 원본 덱 id가 있음 → 그 id들을 모음
export function useSavedDeckIds(enabled = true) {
  const { data } = useQuery({ queryKey: deckKeys.all, queryFn: fetchMyDecks, enabled }); // useDecks와 같은 캐시
  return useMemo(
    () => new Set((data ?? []).map((d) => d.deck.sourceDeckId).filter((id): id is number => id !== null)),
    [data], // 내 덱이 바뀔 때만 다시 계산함
  );
}
// 쓰는 법: const saved = useSavedDeckIds(!!session); saved.has(deck.id) → "저장함" 표시
// enabled를 받는 이유: 둘러보기는 로그인 없이도 열려서, 로그아웃 상태에서 내 덱을 요청하면 401이 남
