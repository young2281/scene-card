// lib/searchHistory.ts — 최근 검색어를 브라우저(localStorage)에 저장함. 검색창 · 둘러보기 화면이 같이 씀
import { useSyncExternalStore } from "react";

const KEY = 'sc-search-history';
const MAX = 8;

function load(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

let current: string[] = load();
const listeners = new Set<() => void>();

function save(next: string[]) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장소를 못 쓰는 환경이면 이번 방문 동안만 기억
  }
  listeners.forEach((l) => l());
}

/** 가장 최근 검색어를 맨 앞에 (같은 검색어는 합침) */
export function addSearch(term: string) {
  const t = term.trim();
  if (!t) return;
  save([t, ...current.filter((x) => x !== t)].slice(0, MAX));
}

export function removeSearch(term: string) {
  save(current.filter((x) => x !== term));
}

export function clearSearches() {
  save([]);
}

export function useSearchHistory(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}
