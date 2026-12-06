// src/vite-env.d.ts — .env 변수 이름 목록. 자동완성 + 오타면 빨간 줄
// vite/client 타입은 tsconfig.app.json의 types에 이미 있어서 이 이름들만 더함
interface ImportMetaEnv {
  readonly VITE_API_BASE: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}
