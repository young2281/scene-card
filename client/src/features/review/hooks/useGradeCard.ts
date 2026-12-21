// features/review/hooks/useGradeCard.ts — 평가 보내기 + 성공하면 정리할 캐시 칸을 meta에 적음
// 12/21: 통계 · 카드 · 복습 큐 무효화를 ReviewPage에서 여기 meta로 옮김 (정리는 lib/queryClient.ts의 syncCaches 한 곳에서)
import { useMutation } from "@tanstack/react-query";
import { cardKeys, profileKeys, reviewKeys } from "../../../lib/queryKeys";
import { gradeCard } from "../api";
import type { Rating } from "../types";

export const useGradeCard = () =>
  useMutation({
    meta: {
      silent: true, // 평가는 뒤에서 저장 → 가운데 로딩 안 띄움
      invalidates: [
        profileKeys.stats, // 별 · 연속일 · 오늘 복습 수
        cardKeys.all, // 저장소 · 홈의 복습 날짜
        reviewKeys.queue, // 홈 "오늘 N장" · 다음에 들어올 때 새 큐 (진행 중인 복습은 TodayReview가 처음 목록을 쥐고 감)
      ],
    },
    mutationFn: ({ id, rating }: { id: number; rating: Rating }) => gradeCard(id, rating),
  });
