// lib/apiClient.ts — 우리 서버로 가는 모든 요청의 출구
// 하는 일: 토큰 붙이기 · 60초 제한 · { success, data | message } 풀기 · 실패는 ApiError로 throw
// 401도 여기선 throw만. 로그아웃은 queryClient, 로그인 화면 이동은 RequireAuth
import { env } from "../config/env";
import { supabase } from "./supabase";

export class ApiError extends Error {
  status: number; // HTTP 상태 코드
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession(); // 요청마다 꺼냄. 만료 직전이면 갱신된 토큰을 줌
  const token = data.session?.access_token;
  const res = await fetch(`${env.apiBase}${path}`, {
    method,
    headers: {
      "Content-Type": body instanceof Blob ? body.type : "application/json", // 이미지 파일이면 그 형식(image/png 등)
      ...(token ? { Authorization: `Bearer ${token}` } : {}), // 로그인 안 했으면 안 붙임 (공유 덱 보기)
    },
    body: body instanceof Blob ? body : body === undefined ? undefined : JSON.stringify(body), // 파일(덱 커버)은 그대로, 나머지는 JSON
    signal: AbortSignal.timeout(60_000), // 60초 지나면 포기 (Render 무료 서버는 자다가 깨는 데 30초 넘게 걸릴 수 있음)
  });
  const json = await res.json().catch(() => ({})); // 빈 응답이어도 안 깨지게
  if (!res.ok) throw new ApiError(res.status, json.message ?? `서버 응답 ${res.status}`); // 서버 message 그대로
  return json.data as T;
}

// 앱이 켜질 때 서버를 미리 깨워 둠 (응답은 안 봄). 첫 화면 요청이 덜 기다리게
export function wakeServer() {
  fetch(`${env.apiBase}/health`).catch(() => {});
}

export const apiClient = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};
