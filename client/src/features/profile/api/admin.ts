// features/profile/api/admin.ts — 관리자 전용. 서버 requireAdmin이 관리자가 아니면 403
import { apiClient } from "../../../lib/apiClient";
import type { Profile } from "../types";

export type UserType = "user" | "admin";

export const fetchAllUsers = () =>
  apiClient.get<{ users: Profile[] }>("/api/profiles/all").then((d) => d.users); // 정지 안 된 사용자만
export const changeUserType = (userId: string, userType: UserType) =>
  apiClient.put<{ user: Profile }>(`/api/profiles/${userId}/type`, { userType }).then((d) => d.user);
