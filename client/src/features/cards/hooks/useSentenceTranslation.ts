// features/cards/hooks/useSentenceTranslation.ts — 영어 문장 → 해석 (카드 편집에서 영어를 고치면 다시 번역)
// 입력을 멈추고 delay(1초) 뒤의 문장으로만 요청함 → 한 글자마다 요청하지 않음. flush()는 기다리지 않고 지금 문장으로 (칸을 떠날 때)
// 요청 · 캐시 · 늦게 온 옛 응답은 TanStack Query가 처리: 문장이 queryKey라 문장이 바뀌면 옛 결과는 안 씀, 같은 문장은 캐시에서 바로
// 원래 문장으로 돌아오면 요청 없이 원래 해석(original.ko)을 돌려줌
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { translateSentence } from "../api";
import { translateKeys } from "../queryKeys";

type Original = { en: string; ko: string }; // 카드에 저장돼 있던 문장 · 해석

export function useSentenceTranslation(text: string, original: Original, delay = 1000) {
  const [settled, setSettled] = useState(text.trim()); // 입력이 멈춘 뒤의 문장 (이 문장으로 번역)
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(text.trim()), delay);
    return () => window.clearTimeout(t); // delay 안에 또 바뀌면 예약 취소
  }, [text, delay]);

  const isOriginal = settled === original.en.trim();
  const q = useQuery({
    queryKey: translateKeys.sentence(settled),
    queryFn: () => translateSentence(settled), // POST /api/translate
    enabled: !!settled && !isOriginal, // 빈 문장 · 원래 문장이면 요청 안 함
    staleTime: Infinity, // 같은 문장 번역은 안 바뀜
  });

  const typing = text.trim() !== settled; // 아직 치는 중 (1초가 안 지남)
  return {
    translated: isOriginal ? original.ko : q.data, // undefined = 아직 없음 · 실패
    waiting: typing || (!isOriginal && !!settled && q.isFetching), // true면 해석 칸 "번역 중…" · 저장 막음
    flush: (value?: string) => setSettled((value ?? text).trim()), // 기다리지 않고 지금 문장으로
  };
}
