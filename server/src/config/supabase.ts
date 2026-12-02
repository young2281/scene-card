import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../types/database.types";
import HttpError from "../utils/httpError";

let client: SupabaseClient<Database> | undefined;

export function getSupabase(): SupabaseClient<Database> {
  if (client) return client;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (
    !url ||
    !key ||
    url.includes("your-project-ref") ||
    key.includes("replace_with")
  ) {
    throw new Error("서버의 SUPABASE_URL과 SUPABASE_SECRET_KEY를 설정하세요.");
  }

  client = createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return client;
}

export function throwDatabaseError(error: {
  code?: string;
  message: string;
}): never {
  // ✏️ 12/1: 맛집 제보 전용 에러(REVIEWER_NOT_ADMIN · SUBMISSION_*) 삭제
  // 아래 LAST_ADMIN · USER_NOT_FOUND · INACTIVE_USER는 관리자 기능(나중에)용으로 남김
  if (error.message.includes("LAST_ADMIN"))
    throw new HttpError(
      409,
      "마지막 관리자의 권한을 해제하거나 계정을 비활성화할 수 없습니다.",
    );
  if (error.message.includes("USER_NOT_FOUND"))
    throw new HttpError(404, "사용자를 찾을 수 없습니다.");
  if (error.message.includes("DECK_NOT_FOUND")) // 12/2 카드 저장 DB 함수(scenecard_create_card)
    throw new HttpError(404, "덱을 찾을 수 없습니다.");
  if (error.message.includes("CARD_NOT_FOUND")) // 12/2 복습 저장 DB 함수(scenecard_review_card)
    throw new HttpError(404, "카드를 찾을 수 없습니다.");
  if (error.message.includes("INACTIVE_USER"))
    throw new HttpError(409, "비활성 계정의 권한을 변경할 수 없습니다.");
  if (error.code === "23505")
    throw new HttpError(409, "이미 등록되었거나 처리된 데이터입니다.");
  if (["23502", "23503", "23514", "22P02"].includes(error.code ?? ""))
    throw new HttpError(400, "입력값 또는 참조한 데이터가 올바르지 않습니다.");
  console.error("[Supabase]", error.code ?? "request", error.message);
  throw new HttpError(503, "Supabase 요청에 실패했습니다.");
}
