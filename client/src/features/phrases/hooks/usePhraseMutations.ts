// features/phrases/hooks/usePhraseMutations.ts — 단어장 바꾸기 (뜻 채우기 · 뜻 고치기 · 빼기) (12/7)
// 응답으로 받은 값만 캐시에 바로 넣음 (setQueryData) → 목록을 다시 받지 않아서 빠름
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deletePhrase, fillMeanings, updatePhrase } from "../api";
import { cardKeys } from "../../../lib/queryKeys";
import { phraseKeys } from "../queryKeys";
import type { WordItem } from "../types";

// 캐시 속 단어장에서 id가 맞는 줄의 뜻만 바꿈
function useSetMeanings() {
  const qc = useQueryClient();
  return (list: { id: number; meaning: string }[]) =>
    qc.setQueryData<WordItem[]>(phraseKeys.all, (old) => {
      if (!old) return old;
      const byId = new Map(list.map((m) => [m.id, m.meaning]));
      return old.map((w) => (byId.has(w.id) ? { ...w, meaning: byId.get(w.id)! } : w));
    });
}

// 뜻 빈 표현들을 AI 한 번에 채우기
export function useFillMeanings() {
  const setMeanings = useSetMeanings();
  return useMutation({ mutationFn: (ids: number[]) => fillMeanings(ids), onSuccess: setMeanings });
}

// 뜻 직접 고치기
export function useUpdatePhrase() {
  const setMeanings = useSetMeanings();
  return useMutation({
    mutationFn: ({ id, meaning }: { id: number; meaning: string }) => updatePhrase(id, meaning),
    onSuccess: (p) => setMeanings([p]),
  });
}

// 단어장에서 빼기 → 캐시에서 그 줄 빼기 + 카드 캐시 다시 받기 (카드 문장의 형광펜도 지워짐)
// 12/21: 카드 캐시 무효화를 WordsPage에서 여기 meta로 옮김
export function useDeletePhrase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deletePhrase(id),
    meta: { invalidates: [cardKeys.all] },
    onSuccess: (_r, id) => qc.setQueryData<WordItem[]>(phraseKeys.all, (old) => old?.filter((w) => w.id !== id)),
  });
}
