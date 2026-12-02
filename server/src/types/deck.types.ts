// 1) 응답: 앱으로 보낼 덱 하나
//    models/deck.model.ts의 변환 함수가 Tables<"decks"> → 이 모양으로 바꿈
export interface DeckData {
  id: number;
  ownerId: string; // 덱 주인 (공유 덱 화면에서 "내 덱인지" 판단용)
  isSaved: boolean; // true = 공유 덱을 저장한 덱(복사본) → "저장한 덱" 탭. 원본이 지워져도 계속 true (12/2 결정)
  sourceDeckId: number | null; // 복사해 온 원본 덱 id. 원본이 지워지면 null (출처는 원본이 살아 있는 동안만)
  title: string;
  description: string; // 없으면 "" (DB DEFAULT)
  isPublic: boolean; // true = 공유 덱 목록에 보임
  category: string; // 없으면 ""
  cardCount: number; // 덱에 담긴 카드 수
  coverUrl: string | null; // null = 커버 이미지 없음
  createdAt: string; // ISO 시각 문자열. 만든 시각
  updatedAt: string; // ISO 시각 문자열. 마지막 수정 시각 (공유 덱 "○일 전 업데이트")
  // ✏️ 12/1: 맛집 RestaurantData처럼 전부 camelCase로 통일 + updatedAt 추가
}

// 2) 덱 생성: 검사(utils/input.ts)를 통과한 값
//    앱이 입력하는 칸만. 빈 값은 검사가 채워 주니까 ? 없이 전부 있음
//    id · ownerId · sourceDeckId · cardCount 는 앱이 정하는 값이 아니라서 없음
export interface CreateDeckInput {
  title: string; // 필수: 없으면 textField(b.title, "title", true)가 400
  description: string; // 없으면 ""   (textField)
  isPublic: boolean; // 없으면 false (booleanField)
  category: string; // 없으면 ""
  coverUrl: string | null; // 없으면 null
}

// 3) 덱 수정: 바꿀 칸만 옴 → 생성 입력의 모든 칸을 선택(?)으로
//    Partial<T> = T의 모든 칸에 ?를 붙인 타입
export type UpdateDeckInput = Partial<CreateDeckInput>;
