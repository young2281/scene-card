// app/GlobalLoading.tsx — 서버에 저장하는 동안 화면 가운데 로딩 하나 (모든 페이지 공통)
// 켜지는 조건: 진행 중인 뮤테이션이 있음 (meta.silent 제외) 또는 track()으로 묶은 작업이 있음
// 뮤테이션 훅은 onSuccess에서 캐시 다시 받기를 return → 새 목록을 받을 때까지 로딩이 유지됨
import { useIsMutating } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { Loading } from "../components/Loading";
import { busyStore } from "../lib/busy";

export function GlobalLoading() {
  const mutating = useIsMutating({ predicate: (m) => !m.options.meta?.silent }); // 평가 · 설정 자동 저장은 조용히
  const tracked = useSyncExternalStore(busyStore.subscribe, busyStore.get);
  return mutating + tracked > 0 ? <Loading variant="overlay" label="저장하고 새로 불러오는 중…" /> : null;
}
