// features/cards/hooks/useCopiedCardIds.ts — 공유 덱 카드 중 "이미 내 카드에 담은" 원본 카드 id 모음 (12/6)
// useSavedDeckIds(덱 버전)의 카드 버전. 쓰는 곳: 공유 덱 상세 ✓ · (예정) 홈 장면 둘러보기 ✓
// 서버의 "같은 카드 두 번 담기 막기"(409)도 같은 sourceCardId로 판단 → 화면과 서버 기준이 같음
import { useMemo } from "react";
import { useCards } from "./useCards";

// 내 카드 중 공유 덱에서 담아 온 카드는 sourceCardId에 원본 카드 id가 있음 → 그 id들을 모음
// 내 카드를 한 번 훑어 Set을 만들고, 쓰는 쪽은 has(id)로 찾기만 → 카드가 많아도 빠름
export function useCopiedCardIds(enabled = true) {
  const { data } = useCards(enabled); // 다른 화면과 같은 캐시라 요청이 늘지 않음
  return useMemo(
    () => new Set((data ?? []).map((c) => c.sourceCardId).filter((id): id is number => id !== null)),
    [data], // 내 카드가 바뀔 때만 다시 계산
  );
}
// 쓰는 법: const copiedIds = useCopiedCardIds(!!session); copiedIds.has(card.id) → ✓
// enabled를 받는 이유: 공유 덱은 로그인 없이도 열려서, 로그아웃 상태에서 내 카드를 요청하면 401이 남
