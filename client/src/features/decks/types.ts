// features/decks/types.ts — 서버 deck.types.ts의 DeckData와 같은 모양 + 목록 응답 모양
export interface Deck {
  id: number;
  ownerId: string; // 덱 주인 (공유 덱 화면에서 "내 덱인지" 판단)
  isSaved: boolean; // true = 공유 덱을 저장한 복사본 → "저장한 덱" 탭
  sourceDeckId: number | null; // 복사해 온 원본 덱 id (원본이 지워지면 null)
  title: string;
  description: string; // 없으면 ""
  isPublic: boolean; // true = 공유 덱 목록에 보임
  category: string; // 없으면 ""
  cardCount: number;
  coverUrl: string | null; // null = 표지 없음 → coverVideoId 썸네일
  createdAt: string;
  updatedAt: string;
}
export interface PublicOwner { name: string; avatar: string } // 만든 사람 (이메일 등은 안 옴)
export interface PublicCard { id: number; videoId: string; original: string; translation: string; startSeconds: number; endSeconds: number } // 공유 덱 카드 (메모 · 복습 상태 없음)

export interface MyDeckItem { deck: Deck; coverVideoId: string | null; cardIds: number[] } // GET /api/decks 한 줄
export interface PublicDeckItem { deck: Deck; owner: PublicOwner | null; saves: number; weeklySaves: number; sampleSentence: string; coverVideoId: string | null } // GET /api/decks/public 한 줄 (saves = 전체 저장 수, weeklySaves = 최근 7일, 12/6)
export interface PublicDeckDetail { deck: Deck; owner: PublicOwner | null; saves: number; cards: PublicCard[] } // GET /api/decks/public/:id

export type DeckInput = { title: string; description?: string; isPublic?: boolean; category?: string };
export type DeckPatch = Partial<DeckInput>;
export type PublicDeckQuery = { category?: string; q?: string; sort?: "popular" | "recent" }; // 검색 · 정렬 (기본 인기순)
