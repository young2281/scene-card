// lib/busy.ts — "서버 작업 중" 개수를 세는 작은 저장소 (React 모름)
// 뮤테이션 여러 개 + 캐시 다시 받기를 한 덩어리로 묶을 때 씀 → 그동안 가운데 로딩(GlobalLoading)이 떠 있음
let count = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const busyStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => count,
};

/** job이 끝날 때까지(성공 · 실패 모두) 로딩을 켜 둠. job의 결과를 그대로 돌려줌 */
export async function track<T>(job: () => Promise<T>): Promise<T> {
  count += 1;
  emit();
  try {
    return await job();
  } finally {
    count -= 1;
    emit();
  }
}
