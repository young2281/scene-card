// features/profile/hooks/useAllUsers.ts — 관리자 화면 사용자 목록
import { useQuery } from "@tanstack/react-query";
import { fetchAllUsers } from "../api/admin";
import { profileKeys } from "../queryKeys";

export const useAllUsers = () => useQuery({ queryKey: profileKeys.users, queryFn: fetchAllUsers });
