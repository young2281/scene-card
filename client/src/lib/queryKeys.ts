// lib/queryKeys.ts — 캐시 칸 이름표(queryKey)를 전부 한 곳에 (12/21)
// 왜 lib에: "어떤 작업이 성공하면 어느 칸을 정리할지"를 각 훅의 meta에 적으려면
//   훅이 다른 기능의 이름표도 불러야 함 (평가 → 통계 · 카드 · 복습 큐). features끼리는 import 금지라
//   이름표만 기능을 모르는 lib로 꺼냄 → 어느 훅이든 여기서 가져다 meta에 적고, 정리는 queryClient.ts의 syncCaches가 함
// 각 features/*/queryKeys.ts는 여기서 다시 내보내기만 함 (기존 import 경로 그대로)

export const cardKeys = {
  all: ["cards"] as const, // 내 카드 전부
  deck: (deckId: number) => ["cards", "deck", deckId] as const, // 덱 안 카드. "cards"로 시작 → 카드를 고치면 같이 새로 받음
};

// 문장 번역 캐시 (cards로 시작하지 않게 따로: 카드를 고칠 때 번역까지 다시 받지 않게)
export const translateKeys = {
  sentence: (text: string) => ["translate", text] as const,
};

export const deckKeys = {
  all: ["decks"] as const, // 내 덱 전부
  publicAll: ["public-decks"] as const, // 공유 덱 전부 (목록 · 하나 모두 이걸로 시작)
  public: (q: object = {}) => ["public-decks", q] as const, // 공유 덱 목록 (검색 조건마다 따로 저장)
  publicOne: (id: string) => ["public-decks", id] as const, // 공유 덱 하나
};

// viewer: 로그인한 사람 id (내 카드를 빼서 결과가 달라짐 → 로그인 · 로그아웃이 바뀌면 따로 받음)
export const exploreKeys = {
  scenes: (q: { category: string; seed: string; at: string; viewer: string | null }) => ["explore-scenes", q] as const,
};

export const phraseKeys = {
  all: ["phrases"] as const, // 내 단어장
};

export const profileKeys = {
  me: ["profile", "me"] as const,
  stats: ["profile", "stats"] as const,
  users: ["profile", "users"] as const, // 관리자 화면 사용자 목록
};

// "cards"와 따로 (카드를 고쳐도 복습 큐는 안 흔들림)
export const reviewKeys = { queue: ["review", "queue"] as const };
