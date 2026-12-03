// config.example.js — config.js를 만들 때 복사할 견본 (git에 올라감)
// 사용법: cp config.example.js config.js → 아래 값을 채움 (config.js는 .gitignore로 안 올라감)
// background만 import해서 씀 (content는 서버에 직접 요청하지 않으니 필요 없음)

// 우리 Express 서버 주소. 배포하면 Render 주소로 바꾸고 manifest의 host_permissions에도 추가
export const API_BASE = "http://localhost:4000";

// Supabase 프로젝트 주소 (server/.env의 SUPABASE_URL과 같은 값)
export const SUPABASE_URL = "https://○○○.supabase.co";

// publishable(공개용) 키: 브라우저에 있어도 되는 키. secret 키는 절대 넣지 않음 (서버 전용)
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_...";
