// server : controller 에서 요청한 동작을 실질적으로 수행하는 곳
// 앱이 보낸 값(body)을 검사해서 types 에서 정의한 타입으로 model 이용해서 변환
// getSupabase()로 DB에 접근해서 patch, select, delete

import { randomUUID } from "node:crypto";
import { getSupabase, throwDatabaseError } from "../config/supabase";
import { profileFromDatabase, profileToUpdate } from "../models/profile.model";
import type { AppUser } from "../types/auth.types";
import type {
  ProfileData,
  ProfileStatsData,
  UpdateProfileInput,
} from "../types/profile.types";
import { dayKeyKst, startOfDayKst } from "../utils/date";
import { remainingToday } from "../utils/review";
import {
  buildHeatmap,
  buildWeek,
  countByDayKst,
  currentStreak,
  heatmapStartKey,
} from "../utils/stats";
import HttpError from "../utils/httpError";
import { imageUploadOptions } from "../utils/upload"; // 12/16: 캐시 1년 옵션
import {
  imageFile,
  intInRange,
  objectBody,
  textField,
  uuid,
} from "../utils/input";

// ──  내 프로필 수정 (PATCH /me) ──
// body는 unknown: 클라이언트가 무엇을 보냈는지 아직 모름 → 검사해서 UpdateProfileInput으로 만듦
export async function updateMe(
  userId: string,
  body: unknown,
): Promise<ProfileData> {
  const b = objectBody(body); // JSON 객체가 아니면 400

  // 보낸 칸만 검사해서 담음 (undefined = 안 보냄 → 건너뜀)
  // UpdateProfileInput에 없는 칸(userType, email 등)은 여기서 아예 안 읽음 → 보내도 무시됨
  const input: UpdateProfileInput = {};
  if (b.name !== undefined) input.name = textField(b.name, "name", true, 80);
  if (b.avatar !== undefined)
    input.avatar = textField(b.avatar, "avatar", false, 2000); // "" = 사진 없음
  if (b.daysEasy !== undefined)
    input.daysEasy = intInRange(b.daysEasy, "daysEasy", 1, 365);
  if (b.daysMid !== undefined)
    input.daysMid = intInRange(b.daysMid, "daysMid", 1, 365);
  if (b.daysHard !== undefined)
    input.daysHard = intInRange(b.daysHard, "daysHard", 1, 365);
  if (b.dailyLimit !== undefined)
    input.dailyLimit = intInRange(b.dailyLimit, "dailyLimit", 1, 200);

  if (Object.keys(input).length === 0)
    throw new HttpError(400, "수정할 값을 하나 이상 보내세요.");

  const { data, error } = await getSupabase()
    .from("profiles")
    .update({ ...profileToUpdate(input), updated_at: new Date().toISOString() }) // updated_at은 규칙이라 service에서
    .eq("id", userId) // ⚠️ userId는 토큰에서 온 값(req.auth.id) → 남의 프로필은 못 고침
    .select("*")
    .single();
  if (error) throwDatabaseError(error);
  return profileFromDatabase(data!);
}

// ──  비활성화 (DELETE /me, 관리자 DELETE /:userId) ──
//  DB 함수 scenecard_deactivate_account
//    함수 안에서 "마지막 관리자는 비활성화 불가(LAST_ADMIN)"를 검사하려고 서버 코드가 아닌 DB 함수로 함
//    그 전에는 이 함수 몸통을 주석 처리해 두면 typecheck 통과
export async function deactivateAccount(userId: string): Promise<void> {
  const { error } = await getSupabase().rpc("scenecard_deactivate_account", {
    p_user_id: userId,
  });
  if (error) throwDatabaseError(error); // LAST_ADMIN → 409, USER_NOT_FOUND → 404 (supabase.ts에 이미 있음)
}

// ──  본인 탈퇴 = 즉시 삭제 (DELETE /me) — 12/9 ──
//  1) 지울 Storage 파일 위치를 먼저 모아 둠 (DB를 지우면 주소를 찾을 수 없음)
//  2) DB 함수 scenecard_delete_account: 마지막 관리자 검사 + auth 계정 삭제 → cascade로 카드 · 덱 · 기록까지
//  3) 사진 · 표지 파일 지우기. 실패해도 계정은 이미 지워졌으니 로그만 (파일은 주소를 추측할 수 없는 이름)
//  관리자가 남을 정지할 때는 위 deactivateAccount(비활성화) 그대로
const COVER_BUCKET = "Deck Cover"; // decks.service와 같은 버킷 (표지 위치 = "주인id/덱id-랜덤값")
export async function deleteAccount(userId: string): Promise<void> {
  const db = getSupabase();
  const avatarPath = avatarPathFromUrl(await currentAvatar(userId));
  const covers = await db.storage.from(COVER_BUCKET).list(userId);
  const coverPaths = (covers.data ?? []).map((f) => `${userId}/${f.name}`);

  const { error } = await db.rpc("scenecard_delete_account", { p_user_id: userId });
  if (error) throwDatabaseError(error); // LAST_ADMIN → 409, USER_NOT_FOUND → 404

  if (avatarPath) {
    const rm = await db.storage.from(AVATAR_BUCKET).remove([avatarPath]);
    if (rm.error) console.error("[delete account: avatar remove failed]", rm.error);
  }
  if (coverPaths.length > 0) {
    const rm = await db.storage.from(COVER_BUCKET).remove(coverPaths);
    if (rm.error) console.error("[delete account: cover remove failed]", rm.error);
  }
}

// -- 관리자 전용 --

// ──  관리자: 활성 사용자 목록 (GET /all) ──
// 관리자가 보는 화면이라 ProfileData 전체를 보내도 됨 (requireAdmin이 입구에서 막음)
export async function getAllUsers(): Promise<ProfileData[]> {
  const { data, error } = await getSupabase()
    .from("profiles")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throwDatabaseError(error);
  return (data ?? []).map(profileFromDatabase);
}

// ──  관리자: 등급 변경 (PUT /:userId/type) ──
export async function changeUserType(
  userIdParam: string,
  body: unknown,
): Promise<ProfileData> {
  const userId = uuid(userIdParam); // 주소의 :userId는 아무 글자나 올 수 있어서 검사
  const { userType } = objectBody(body);
  if (userType !== "user" && userType !== "admin")
    throw new HttpError(400, "userType은 user 또는 admin이어야 합니다.");
  const { data, error } = await getSupabase().rpc("scenecard_set_user_type", {
    p_user_id: userId,
    p_user_type: userType,
  });
  if (error) throwDatabaseError(error);
  return profileFromDatabase(data![0]); // 함수가 바뀐 줄을 배열로 돌려줌
}

// ── 내 프로필 통계 (GET /me/stats, 12/2 추가) ──
// DB에서 숫자 재료만 가져오고, 계산은 utils/stats.ts (하루 기준은 utils/date.ts의 한국 자정)
// "오늘 복습한 수"는 히트맵 오늘 칸과 같은 값 → 복습 대기열(cards.service)의 남은 장수와 기준이 같음
export async function getMyStats(user: AppUser): Promise<ProfileStatsData> {
  const db = getSupabase();
  const now = new Date();
  const todayKey = dayKeyKst(now); // "2026-12-02" (한국 기준 오늘)
  const start = heatmapStartKey(todayKey); // 히트맵 첫 칸 (3주 전 일요일)

  // 한 번에 동시에 요청 (서로 기다릴 필요 없음)
  const [logs, saved, cards, mine, savedDecks, due] = await Promise.all([
    // ① 히트맵 기간(최대 21일)의 복습 기록만 → 히트맵 · 최근 7일 · 오늘 복습한 수
    db.from("review_logs").select("reviewed_at")
      .eq("owner_id", user.id)
      .gte("reviewed_at", startOfDayKst(start).toISOString()),
    // ② 누적값 (복습할 때마다 DB 함수가 갱신해 둔 값)
    db.from("profiles").select("star_count, streak_days, best_streak_days, last_study_day")
      .eq("id", user.id).single(),
    // ③ 개수만 필요한 것들: head: true = 줄은 안 받고 count만
    db.from("cards").select("*", { count: "exact", head: true }).eq("owner_id", user.id),
    db.from("decks").select("*", { count: "exact", head: true }).eq("owner_id", user.id).eq("is_saved", false),
    db.from("decks").select("*", { count: "exact", head: true }).eq("owner_id", user.id).eq("is_saved", true),
    db.from("cards").select("*", { count: "exact", head: true }).eq("owner_id", user.id)
      .or(`next_review_at.is.null,next_review_at.lte.${now.toISOString()}`), // 복습할 때가 된 카드
  ]);
  for (const r of [logs, saved, cards, mine, savedDecks, due]) if (r.error) throwDatabaseError(r.error);

  const countByDay = countByDayKst(logs.data ?? []);
  const todayReviewed = countByDay.get(todayKey) ?? 0;
  const p = saved.data!;

  return {
    stars: p.star_count,
    streakDays: currentStreak(p.streak_days, p.last_study_day, todayKey), // 끊겼으면 0
    bestStreakDays: p.best_streak_days,
    savedCards: cards.count ?? 0,
    myDeckCount: mine.count ?? 0,
    savedDeckCount: savedDecks.count ?? 0,
    todayReviewed,
    // 복습할 카드 수와 "하루 한도 - 오늘 한 수" 중 작은 쪽 (복습 대기열이 실제로 보여 줄 장수)
    todayRemaining: Math.min(due.count ?? 0, remainingToday(user.dailyLimit, todayReviewed)),
    heatmap: buildHeatmap(countByDay, todayKey),
    week: buildWeek(countByDay, todayKey),
  };
}

// ── 프로필 사진 (Storage) ──
// 대시보드에서 만든 버킷 이름과 똑같이 (Public · 2MB · jpeg/png/webp)
// public이라 주소만 알면 열림 → 파일 이름에 랜덤값을 섞어 주소를 추측할 수 없게 함
const AVATAR_BUCKET = "Avatar";

// 공개 주소 만들기 (DB avatar에 저장하는 값)
function avatarPublicUrl(path: string): string {
  return getSupabase().storage.from(AVATAR_BUCKET).getPublicUrl(path).data
    .publicUrl;
}

// 공개 주소 → Storage 안 파일 위치 (지울 때 필요)
// 우리 버킷 주소가 아니면(직접 넣은 외부 URL, 소셜 로그인 사진 등) null → 안 지움
function avatarPathFromUrl(url: string | null): string | null {
  if (!url) return null;
  const prefix = avatarPublicUrl(""); // ".../object/public/<버킷>/" 까지
  if (!url.startsWith(prefix)) return null;
  return decodeURIComponent(url.slice(prefix.length).split("?")[0]);
}

// 지금 저장된 사진 주소 (바꾸거나 지울 때 옛 파일을 찾으려고)
async function currentAvatar(userId: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("profiles")
    .select("avatar")
    .eq("id", userId)
    .single();
  if (error) throwDatabaseError(error);
  return data!.avatar;
}

// ── 사진 올리기 · 바꾸기 (PUT /api/profiles/me/avatar) ──
// body = 이미지 Buffer (routes의 express.raw가 Content-Type이 이미지일 때만 Buffer로 만듦)
export async function uploadAvatar(
  userId: string,
  body: unknown,
): Promise<ProfileData> {
  const type = imageFile(body); // 진짜 jpeg/png/webp인지 검사 (utils/input). 아니면 415
  const oldUrl = await currentAvatar(userId);

  const db = getSupabase();
  const path = `${userId}-${randomUUID()}`; // 올릴 때마다 새 이름 → 브라우저가 옛 사진(캐시)을 보여 줄 일 없음
  const up = await db.storage
    .from(AVATAR_BUCKET)
    .upload(path, body as Buffer, imageUploadOptions(type)); // 12/16: 이전 { contentType: type } (캐시 기본 1시간) → 캐시 1년
  if (up.error) {
    console.error("[avatar upload failed]", up.error);
    throw new HttpError(500, "사진 업로드에 실패했습니다.");
  }

  const user = await updateMe(userId, { avatar: avatarPublicUrl(path) }); // 저장은 기존 updateMe로

  // 예전 사진 파일 지우기. 실패해도 새 사진은 이미 저장됐으니 로그만
  const oldPath = avatarPathFromUrl(oldUrl);
  if (oldPath) {
    const rm = await db.storage.from(AVATAR_BUCKET).remove([oldPath]);
    if (rm.error) console.error("[old avatar remove failed]", rm.error);
  }
  return user;
}

// ── 사진 지우기 (DELETE /api/profiles/me/avatar) ──
// 지운 뒤 avatar = "" → 클라이언트는 기본 아이콘을 보여 줌
export async function removeAvatar(userId: string): Promise<ProfileData> {
  const oldPath = avatarPathFromUrl(await currentAvatar(userId));
  if (oldPath) {
    const rm = await getSupabase().storage.from(AVATAR_BUCKET).remove([oldPath]);
    if (rm.error) {
      console.error("[avatar remove failed]", rm.error);
      throw new HttpError(500, "사진 삭제에 실패했습니다.");
    }
  }
  return updateMe(userId, { avatar: "" });
}
