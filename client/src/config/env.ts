// config/env.ts — 환경 변수는 여기서만 읽음. 빈 값이면 앱 시작할 때 바로 에러
// 다른 파일은 import.meta.env 대신 env.apiBase처럼 여기서 가져다 씀
function required(name: "VITE_API_BASE" | "VITE_SUPABASE_URL" | "VITE_SUPABASE_PUBLISHABLE_KEY"): string {
  const v = import.meta.env[name];
  if (!v) throw new Error(`.env에 ${name}이 없습니다`);
  return v;
}

export const env = {
  apiBase: required("VITE_API_BASE"), // Express 서버 주소. 배포하면 Render 주소
  supabaseUrl: required("VITE_SUPABASE_URL"), // 로그인용 Supabase 주소
  supabaseKey: required("VITE_SUPABASE_PUBLISHABLE_KEY"), // 공개용 키만
  // 선택 (없어도 됨): 크롬 웹스토어 주소. 비어 있으면 수업용 zip 설치 안내, 있으면 "Chrome에 추가" 버튼 (12/7)
  //   스토어 승인이 나면 Vercel 환경변수에 넣고 다시 배포만 하면 됨 (코드 수정 X)
  extensionStoreUrl: import.meta.env.VITE_EXTENSION_STORE_URL?.trim() ?? "",
};
