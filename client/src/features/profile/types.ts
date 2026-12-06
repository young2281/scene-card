// features/profile/types.ts — 서버 ProfileData(types/profile.types.ts)와 같은 모양
export interface Profile {
  id: string; // auth.users.id (uuid)
  email: string;
  name: string; // 화면에 보이는 이름
  avatar: string; // 프로필 사진 URL, 없으면 ''
  provider: string; // 'email' | 'google' ...
  userType: string; // 'user' | 'admin'
  isActive: boolean; // false면 정지된 계정
  daysEasy: number; // '기억함' 기본 간격(일)
  daysMid: number; // '헷갈림' 간격(일)
  daysHard: number; // '모름' 간격(일)
  dailyLimit: number; // 하루 최대 복습 카드 수
  createdAt: string; // ISO 시각
  updatedAt: string;
}

// 서버 ProfileStatsData와 같은 모양
export interface ProfileStats {
  stars: number; // '기억함' 누른 총 횟수
  streakDays: number; // 지금 연속 학습일
  bestStreakDays: number; // 최고 연속 학습일
  savedCards: number; // 내 카드 수
  myDeckCount: number; // 내가 만든 덱 수
  savedDeckCount: number; // 저장한 덱 수
  todayReviewed: number; // 오늘 복습한 수
  todayRemaining: number; // 오늘 더 복습할 수
  heatmap: { date: string; label: string; cards: number; intensity: number; today?: true; future?: true }[]; // 최근 3주 21칸
  week: { date: string; label: string; done: boolean; today?: true }[]; // 최근 7일
}
