// features/phrases/api.ts — 단어장 서버 요청 (주소 하나당 함수 하나, 12/7)
import { apiClient } from "../../lib/apiClient";
import type { WordItem } from "./types";

export const fetchPhrases = () => apiClient.get<{ phrases: WordItem[] }>("/api/phrases").then((d) => d.phrases); // 최근 칠한 순
// 뜻 빈 표현들 → 서버가 AI 한 번에 묻고 저장 → [{ id, meaning }]
export const fillMeanings = (ids: number[]) =>
  apiClient.post<{ meanings: { id: number; meaning: string }[] }>("/api/phrases/meanings", { ids }).then((d) => d.meanings);
export const updatePhrase = (id: number, meaning: string) =>
  apiClient.patch<{ phrase: { id: number; meaning: string } }>(`/api/phrases/${id}`, { meaning }).then((d) => d.phrase);
export const deletePhrase = (id: number) => apiClient.delete(`/api/phrases/${id}`);
