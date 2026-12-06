// src/types/card.types.ts
// 앱과 주고받는 카드 모양 (camelCase).
// DB 모양(snake_case)은 database.types.ts의 Tables<"cards">가 담당.

// 1) 응답: 앱으로 보낼 카드 하나
//    models/card.model.ts의 변환 느함수가 Tables<"cards"> → 이 모양으로 바꿈
export interface CardData {
  id: number;
  sourceCardId: number | null; // null = 내가 저장한 원본, 숫자 = 복사해 온 카드
  videoId: string; // 유튜브 영상 id
  original: string; // 원문 문장
  translation: string; // 번역
  memo: string; // 없으면 ""
  startSeconds: number; // 장면 시작 초
  endSeconds: number; // 장면 끝 초

  // 복습 상태 (복습 화면 · "복습할 카드 N장" 표시용)
  easyStreak: number; // '기억함' 연속 횟수
  lastRating: number | null; // 마지막 평가 1=모름 2=헷갈림 3=기억함, null = 새 카드 (12/2 추가, 복습 우선순위용)
  intervalDays: number; // 마지막에 정한 복습 간격(일)
  lastReviewedAt: string | null; // null = 한 번도 복습 안 함
  nextReviewAt: string | null; // null = 새 카드 (바로 복습 대상)
  createdAt: string; // "오늘 저장한 카드" 표시에 씀 (EnglishCard LibraryPage)
  phrases: PhraseData[]; // 12/7 형광펜으로 칠한 표현 (내 카드 목록 · 저장 응답에만 채움, 다른 곳은 [])
  // ownerId는 뻬: 카드는 항상 "내 카드"만 내려주니까 필요 없음
}

// 1-1) 공유 덱 응답: 남에게 보여 줄 카드 (CardData에서 개인 정보 칸을 뺀 모양)
//      memo · 복습 상태(easyStreak 등) · createdAt은 만든 사람의 개인 정보라 없음
//      Pick = CardData에서 고른 칸만 → CardData 칸 이름이 바뀌면 여기서도 에러로 알려 줌
//      ⚠️ 타입은 "모양 약속"일 뿐 실행할 때 칸을 지워 주지 않음 → 실제로 빼는 건 models의 publicCardFromDatabase
export type PublicCardData = Pick<
  CardData,
  "id" | "videoId" | "original" | "translation" | "startSeconds" | "endSeconds"
>;

// 2) 복습 목록용: 카드 + 버튼 아래 "N일 뒤" 미리 계산한 값
//    extends = CardData의 칸을 전부 갖고 + 칸을 더함 (Java extends와 같은 느낌)
export interface ReviewCardData extends CardData {
  nextDays: [number, number, number]; // [모름, 헷갈림, 기억함]을 누르면 각각 며칠 뒤
}

// 3) 카드 저장: 검사(utils/input.ts)를 통과한 값 (익스텐션이 보냄)
//    id · ownerId · 복습 상태는 앱이 정하는 값이 아니라서 없음
// 12/7 형광펜: 칠한 표현 (위치가 아니라 글자 그대로 → 문장을 고쳐도 안 틀어짐, 보여 줄 때 문장에서 다시 찾음)
//   occurrence: 같은 표현이 문장에 여러 번 나오면 몇 번째인지 (0부터, 대소문자 무시)
export interface PhraseData {
  text: string;
  occurrence: number;
}

export interface CreateCardInput {
  videoId: string; // 필수: videoId() 검사
  original: string; // 필수: textField(…, true)
  translation: string; // 없으면 ""
  memo: string; // 없으면 ""
  startSeconds: number; // 없으면 0, seconds() 검사
  endSeconds: number; // 필수: 없으면 seconds()가 400 (12/1 결정) + "시작보다 뒤인지"는 service에서
  deckId: number | null; // 저장하면서 바로 넣을 내 덱 (null = 정리 안 된 카드)
  //                           ↑ cards 테이블 칸이 아니라 deck_cards에 들어감
  phrases: PhraseData[]; // 12/7 형광펜 (없으면 []) → card_phrases 표
}

// 4) 카드 수정: 바꿀 칸만 옴
//    Pick = 고른 칸만, Partial = 전부 ?. videoId · deckId는 수정으로 못 바꿈
export type UpdateCardInput = Partial<
  Pick<
    CreateCardInput,
    "original" | "translation" | "memo" | "startSeconds" | "endSeconds"
  >
>;

// 5) 복습 평가
export type Rating = 1 | 2 | 3; // 1=모름, 2=헷갈림, 3=기억함 (input.ts의 rating()이 검사)

// 평가 저장 후 응답 (EnglishCard gradeCard가 돌려주던 모양)
export interface ReviewResult {
  card: CardData; // 갱신된 카드
  intervalDays: number; // 이번에 정해진 간격
  nextReviewAt: string; // 다음 복습 시각
}
