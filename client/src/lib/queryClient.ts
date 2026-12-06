// lib/queryClient.ts — 서버에서 받아 온 데이터(server state)를 관리함 (로그인 상태는 AuthProvider가 관리)
// 같은 queryKey(['cards'])를 쓰는 컴포넌트는 같은 캐시를 공유 (없으면 호출하는 페이지마다 state가 따로 생김)
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./apiClient";
import { supabase } from "./supabase";

// 401(서버가 토큰 거부)이면 브라우저도 로그아웃
function onApiError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) void supabase.auth.signOut();
}

export const queryClient = new QueryClient({ // 서버 데이터를 모아 저장하고, 모든 페이지가 이 값을 같이 씀
  queryCache: new QueryCache({ onError: onApiError }), // useQuery 결과를 저장함. 쿼리 에러를 여기서 한 번에 처리함
  mutationCache: new MutationCache({ onError: onApiError }), // useMutation 상태를 저장함. 뮤테이션 에러를 여기서 한 번에 처리함
  defaultOptions: { // 모든 쿼리의 기본 옵션
    queries: {
      staleTime: 30_000, // 받아 온 데이터를 30초 동안 fresh로 보고, 그동안은 다시 안 받음
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2, // 5xx 네트워크 에러는 2번 확인, (4xx는 한번만 함)
      refetchOnWindowFocus: true, // 다른 탭에서 돌아오면 서버에서 다시 받아 옴 (확장에서 저장한 카드도 바로 보임)
    },
  },
});
