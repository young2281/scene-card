// features/cards/hooks/useCards.ts — 내 카드 목록을 받아옴. 여러 화면이 불러도 같은 queryKey라 요청은 한 번만 함
// 돌려주는 것: data(카드 배열) · isPending(받는 중) · isError · error · refetch(다시 받기)
import { useQuery } from "@tanstack/react-query";
import { fetchMyCards } from "../api";
import { cardKeys } from "../queryKeys";

export const useCards = (enabled = true) => useQuery({ queryKey: cardKeys.all, queryFn: fetchMyCards, enabled }); // enabled: 로그아웃이면 false (홈에서 401 안 나게)
// 정리 안 된 카드 · 카드가 속한 덱은 pages/hooks/useCardDecks.ts에서 계산함
