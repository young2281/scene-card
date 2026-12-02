// server : controller 에서 요청한 동작을 실질적으로 수행하는 곳
// 앱이 보낸 값(body)을 검사해서 types 에서 정의한 타입으로 model 이용해서 변환
// getSupabase()로 DB에 접근해서 patch, select, delete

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
import { intInRange, objectBody, textField, uuid } from "../utils/input";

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
