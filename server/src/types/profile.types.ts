// src/types/profile.types.ts
// 앱과 주고받는 프로필 모양 (camelCase). DB 모양(snake_case)은 database.types.ts의 Tables<"profiles">.
// 규칙(12/1 결정): 모양 = types/, 바꾸는 함수 = models/ → 변환은 models/profile.model.ts

// 1) 응답: 프로필 · 학습 설정 화면에 보낼 모양
//    models/profile.model.ts의 profileFromDatabase가 Tables<"profiles"> → 이 모양으로 바꿈
export interface ProfileData {
  id: string; // = auth.users.id (uuid)
  email: string; // 로그인 이메일 (Supabase Auth가 주인)
  name: string; // 화면에 보이는 이름
  avatar: string; // 프로필 사진 URL, 없으면 ''
  provider: string; // 'email' | 'google' | ... (가입 방식)
  userType: string; // 'user' | 'admin' (생성 타입이 string이라 일단 string)
  isActive: boolean; // false = 정지된 계정
  daysEasy: number; // '기억함' 기본 간격(일) — 실제 간격 = daysEasy × easyStreak (최대 60일)
  daysMid: number; // '헷갈림' 간격(일)
  daysHard: number; // '모름' 간격(일)
  dailyLimit: number; // 하루 최대 복습 카드 수
  createdAt: string; // ISO 시각 문자열
  updatedAt: string; // ✏️ 12/1 추가: 마지막 수정 시각 (service에서 갱신)
}

// 남에게 보여 줘도 되는 프로필 (공유 덱의 "만든 사람")
// handle은 12/2에 삭제함: 화면엔 name만, 사람 구분은 ownerId(uuid)로
export interface PublicProfileData {
  name: string;
  avatar: string;
}

// 못 바꾸는 칸: id · createdAt · updatedAt(자동), email · provider(Auth가 주인), userType · isActive
export type UpdateProfileInput = Partial<
  Pick<
    ProfileData,
    | "name"
    | "avatar"
    | "daysEasy"
    | "daysMid"
    | "daysHard"
    | "dailyLimit"
  >
>;

// 프로필 화면 통계 (GET /api/profiles/me/stats, 12/2 추가)
//   계산은 utils/stats.ts, DB 조회는 services/profiles.service.ts getMyStats
export interface ProfileStatsData {
  stars: number; // '기억함' 누른 총 횟수
  streakDays: number; // 지금 연속 학습일 (오늘 아직 안 했으면 어제까지)
  bestStreakDays: number; // 최고 연속 학습일
  savedCards: number; // 내 카드 수
  myDeckCount: number; // 내가 만든 덱 수 (is_saved false)
  savedDeckCount: number; // 저장한 덱 수 (is_saved true)
  todayReviewed: number; // 오늘(한국 기준) 복습한 수 = 히트맵 오늘 칸
  todayRemaining: number; // 오늘 더 복습할 수 = GET /api/cards/review 장수와 같은 계산
  heatmap: {
    date: string;
    label: string;
    cards: number;
    intensity: number;
    today?: true;
    future?: true;
  }[]; // 최근 3주 21칸
  week: { date: string; label: string; done: boolean; today?: true }[]; // 최근 7일
}
