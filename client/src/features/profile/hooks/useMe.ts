// features/profile/hooks/useMe.ts — 내 프로필(닉네임 · 복습 설정). 여러 화면이 불러도 요청은 한 번
import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "../api/profile";
import { profileKeys } from "../queryKeys";

export const useMe = (enabled = true) =>
  useQuery({ queryKey: profileKeys.me, queryFn: fetchMe, enabled }); 
// 로그인했을 때만 부름 (AppLayout의 LoggedInNav · 프로필 · Welcome)
