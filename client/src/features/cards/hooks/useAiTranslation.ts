// features/cards/hooks/useAiTranslation.ts — "AI로 다시 해석" 버튼 (Gemini)
// 버튼으로 한 번 부르는 거라 useQuery(자동) 대신 useMutation
// meta.silent: 전체 화면 로딩(GlobalLoading) 대신 버튼 글자만 "AI 해석 중…"으로 바뀜
// 결과는 부른 쪽(CardEditor)이 onSuccess에서 해석 칸에 넣음 → 마음에 안 들면 손으로 고치면 됨
import { useMutation } from "@tanstack/react-query";
import { translateSentenceAi } from "../api";

export function useAiTranslation() {
  return useMutation({
    mutationFn: (text: string) => translateSentenceAi(text), // POST /api/translate { text, engine: "ai" }
    meta: { silent: true },
  });
}
