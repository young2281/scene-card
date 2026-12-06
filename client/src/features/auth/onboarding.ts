// features/auth/onboarding.ts — 처음 설정(Welcome)을 끝냈는지. RequireAuth · 홈이 같이 씀
// Welcome에서 확인을 누르면 로그인 정보(user_metadata)에 onboarded: true가 저장됨 (api.ts의 markOnboarded)
import type { Session } from "@supabase/supabase-js";

export const isOnboarded = (session: Session) => session.user.user_metadata.onboarded === true;
