// features/profile/api/profile.ts — 서버는 { user }로 줌 → user만 꺼내서 돌려줌
import { apiClient } from "../../../lib/apiClient";
import type { Profile, ProfileStats } from "../types";

export const fetchMe = () =>
  apiClient.get<{ user: Profile }>("/api/profiles/me").then((d) => d.user); // GET /api/profiles/me

// 내 프로필 고치기. 서버가 값 범위를 검사함: days* 1~365일, dailyLimit 1~200장 (벗어나면 400)
export type ProfilePatch = Partial<
  Pick<Profile, "name" | "avatar" | "daysEasy" | "daysMid" | "daysHard" | "dailyLimit">
>;
export const updateMe = (patch: ProfilePatch) =>
  apiClient.patch<{ user: Profile }>("/api/profiles/me", patch).then((d) => d.user); // PATCH /api/profiles/me

// 프로필 사진. 덱 표지와 같은 방식 (파일을 body로 그대로)
export const uploadAvatar = (file: File) =>
  apiClient.put<{ user: Profile }>("/api/profiles/me/avatar", file).then((d) => d.user); // jpeg · png · webp, 2MB까지
export const removeAvatar = () =>
  apiClient.delete<{ user: Profile }>("/api/profiles/me/avatar").then((d) => d.user); // 사진 없음으로

export const fetchMyStats = () =>
  apiClient.get<{ stats: ProfileStats }>("/api/profiles/me/stats").then((d) => d.stats); // GET /api/profiles/me/stats
export const deleteMe = () => apiClient.delete<null>("/api/profiles/me"); // 12/9: 계정 · 카드 · 덱 즉시 삭제
// export const deactivateMe = () => apiClient.delete<null>("/api/profiles/me"); // ← 12/9 비활성화 → 삭제로 이름 변경
