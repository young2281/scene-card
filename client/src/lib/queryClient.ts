// lib/queryClient.ts — 서버에서 받아 온 데이터(server state)를 관리함 (로그인 상태는 AuthProvider가 관리)
// 같은 queryKey(['cards'])를 쓰는 컴포넌트는 같은 캐시를 공유 (없으면 호출하는 페이지마다 state가 따로 생김)
import { MutationCache, QueryCache, QueryClient, type QueryKey } from "@tanstack/react-query";
import { ApiError } from "./apiClient";
import { supabase } from "./supabase";

// 401(서버가 토큰 거부)이면 브라우저도 로그아웃
function onApiError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) void supabase.auth.signOut();
}

// 12/8 데이터 일관성: 작업(뮤테이션)이 성공하면 meta에 적힌 이름표의 캐시를 정리함
//   왜 여기서: 카드를 지우면 복습 · 홈 숫자 · 단어장 캐시도 바뀌어야 하는데, features끼리는 import 금지라
//   카드 훅이 다른 기능 파일을 못 가져옴 → 훅은 이름표만 글자로 적고, 실제 정리는 이 공용 규칙이 함 (lib는 기능을 모름)
//   invalidates: "낡았으니 다시 받아" — 보고 있는 화면은 바로, 안 보는 화면도 뒤에서 미리 다시 받음 (refetchType: "all")
//   removes: 복사본을 버림 — 다음에 열면 처음부터 새로 받음 (복습은 처음 받은 목록을 끝까지 쥐고 가서, 옛 목록이 아예 안 보이게)
type CacheMeta = { invalidates?: QueryKey[]; removes?: QueryKey[] };
async function syncCaches(meta: unknown) {
  const { invalidates = [], removes = [] } = (meta ?? {}) as CacheMeta;
  for (const queryKey of removes) queryClient.removeQueries({ queryKey });
  await Promise.all(invalidates.map((queryKey) => queryClient.invalidateQueries({ queryKey, refetchType: "all" })));
}

export const queryClient = new QueryClient({ // 서버 데이터를 모아 저장하고, 모든 페이지가 이 값을 같이 씀
  queryCache: new QueryCache({ onError: onApiError }), // useQuery 결과를 저장함. 쿼리 에러를 여기서 한 번에 처리함
  // mutationCache: new MutationCache({ onError: onApiError }), ← 12/8 주석: 성공하면 meta의 이름표 정리(syncCaches) 추가
  mutationCache: new MutationCache({
    onError: onApiError, // useMutation 상태를 저장함. 뮤테이션 에러를 여기서 한 번에 처리함
    onSuccess: (_data, _vars, _ctx, mutation) => syncCaches(mutation.meta), // 12/8: 성공 → meta.invalidates · removes 정리
  }),
  defaultOptions: { // 모든 쿼리의 기본 옵션
    queries: {
      staleTime: 30_000, // 받아 온 데이터를 30초 동안 fresh로 보고, 그동안은 다시 안 받음
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2, // 5xx 네트워크 에러는 2번 확인, (4xx는 한번만 함)
      refetchOnWindowFocus: true, // 다른 탭에서 돌아오면 서버에서 다시 받아 옴 (확장에서 저장한 카드도 바로 보임)
    },
  },
});
