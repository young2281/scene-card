// features/review/api.ts — 복습 서버 요청 함수
import { apiClient } from "../../lib/apiClient";
import type { Rating, ReviewCard, ReviewResult } from "./types";

export const fetchReviewQueue = () =>
  apiClient.get<{ cards: ReviewCard[] }>("/api/cards/review").then((d) => d.cards); // 오늘 복습할 카드 (하루 한도까지)
export const gradeCard = (id: number, rating: Rating) =>
  apiClient.post<ReviewResult>(`/api/cards/${id}/review`, { rating }); // POST /api/cards/:id/review
