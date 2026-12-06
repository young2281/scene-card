// features/explore/hooks/useScenes.ts — 장면 피드 무한 스크롤 (12개씩)
// seed · at은 feedSession에서 → 같은 순서로 이어 받음. 주제마다 따로 캐시 → 주제를 바꿨다 돌아와도 바로 보임
import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchScenes } from "../api";
import { feedSession } from "../feedSession";
import { exploreKeys } from "../queryKeys";

export function useScenes(category: string, viewer: string | null) {
  const { seed, at } = feedSession();
  return useInfiniteQuery({
    queryKey: exploreKeys.scenes({ category, seed, at, viewer }),
    queryFn: ({ pageParam }) => fetchScenes({ seed, at, category, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined, // undefined = 더 없음
    staleTime: Infinity, // 같은 seed · at이면 결과가 같음 → 다시 요청할 이유 없음 (✓는 내 카드에서 따로 계산)
  });
}
