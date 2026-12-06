// features/phrases/hooks/usePhrases.ts — 내 단어장 목록 (12/7)
import { useQuery } from "@tanstack/react-query";
import { fetchPhrases } from "../api";
import { phraseKeys } from "../queryKeys";

export const usePhrases = () => useQuery({ queryKey: phraseKeys.all, queryFn: fetchPhrases });
