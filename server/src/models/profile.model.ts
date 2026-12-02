// src/models/profile.model.ts
// 역할: 프로필 "한 건"의 모양을 바꾸는 함수 모음 (DB 접속 · 검사 · 응답은 안 함)
//   - DB 한 줄(Tables<"profiles">, snake_case) → 앱 모양(ProfileData, camelCase)
//   - 설정 변경 입력(UpdateProfileInput) → DB update 모양(TablesUpdate<"profiles">)

import type { Tables, TablesUpdate } from "../types/database.types";
import type {
  ProfileData,
  PublicProfileData,
  UpdateProfileInput,
} from "../types/profile.types";

// 1) DB → 앱
//    쓰는 곳: middleware/auth.middleware.ts (req.auth = profileFromDatabase(row))
//            services/profiles.service.ts (프로필 조회 · 수정 응답)
export function profileFromDatabase(row: Tables<"profiles">): ProfileData {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatar: row.avatar,
    provider: row.provider,
    userType: row.user_type,
    isActive: row.is_active,
    daysEasy: row.days_easy, // snake_case → camelCase
    daysMid: row.days_mid,
    daysHard: row.days_hard,
    dailyLimit: row.daily_limit,
    createdAt: row.created_at,
    updatedAt: row.updated_at, // ✏️ 12/1 추가
  };
}

// 2) 앱 → DB: 보낸 칸만 옮김
//    안 보낸 칸까지 넣으면 undefined로 덮어쓸 수 있어서 하나씩 확인
//    예) await getSupabase().from("profiles").update(profileToUpdate(input)).eq("id", userId)
export function profileToUpdate(
  input: UpdateProfileInput,
): TablesUpdate<"profiles"> {
  const row: TablesUpdate<"profiles"> = {};
  if (input.name !== undefined) row.name = input.name; // ✏️ 12/1 빠져 있던 줄
  if (input.avatar !== undefined) row.avatar = input.avatar;
  if (input.daysEasy !== undefined) row.days_easy = input.daysEasy;
  if (input.daysMid !== undefined) row.days_mid = input.daysMid;
  if (input.daysHard !== undefined) row.days_hard = input.daysHard;
  if (input.dailyLimit !== undefined) row.daily_limit = input.dailyLimit;
  return row;
}

// 3) ✏️ 12/1 추가: DB → 남에게 보여 줄 프로필 (두 칸만, 12/2 handle 삭제)
//    두 칸만 골라 "새 객체"를 만들어서, 나머지 칸(email 등)은 응답에 아예 안 들어감
//    쓰는 곳: 공유 덱 service ("만든 사람" 표시)
export function publicProfileFromDatabase(
  row: Pick<Tables<"profiles">, "name" | "avatar">,
): PublicProfileData {
  return {
    name: row.name,
    avatar: row.avatar,
  };
}
