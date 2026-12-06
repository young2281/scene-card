// features/review/hooks/useGradeCard.ts — 평가 보내기만. 통계 · 카드 캐시 무효화는 ReviewPage에서 함
import { useMutation } from "@tanstack/react-query";
import { gradeCard } from "../api";
import type { Rating } from "../types";

export const useGradeCard = () =>
  useMutation({
    meta: { silent: true }, // 평가는 뒤에서 저장 → 가운데 로딩 안 띄움
    mutationFn: ({ id, rating }: { id: number; rating: Rating }) => gradeCard(id, rating),
  });
