// features/review/hooks/useReviewQueue.ts — 오늘 복습할 카드 목록
import { useQuery } from "@tanstack/react-query";
import { fetchReviewQueue } from "../api";
import { reviewKeys } from "../queryKeys";

export const useReviewQueue = () =>
  useQuery({ queryKey: reviewKeys.queue, queryFn: fetchReviewQueue, refetchOnWindowFocus: false }); // 복습 도중 탭을 오가도 큐가 안 바뀌게
