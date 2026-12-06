// features/cards/queryKeys.ts — 캐시 이름표를 한 곳에 (오타 방지)
export const cardKeys = {
  all: ["cards"] as const, // 내 카드 전부
  deck: (deckId: number) => ["cards", "deck", deckId] as const, // 덱 안 카드. "cards"로 시작 → 카드를 고치면 같이 새로 받음
};

// 문장 번역 캐시 (cards로 시작하지 않게 따로: 카드를 고칠 때 번역까지 다시 받지 않게)
export const translateKeys = {
  sentence: (text: string) => ["translate", text] as const,
};
