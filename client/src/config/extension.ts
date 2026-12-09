// config/extension.ts — 익스텐션 배포 정보 (12/7)
// zip은 client/public/downloads/에 있음 → Vercel이 그대로 내보냄 (https://scene-card.vercel.app/downloads/…)
// 버전 · zip은 scripts/pack-extension.sh가 같이 바꿈 (손으로 고치지 않아도 됨)
export const EXTENSION_VERSION = "0.1.4";
export const EXTENSION_ZIP_URL = "/downloads/scenecard-extension.zip";

// 개인정보처리방침에 적는 문의 메일
// 🤔 아직 비어 있음 → 나영이 받을 메일 주소를 넣어야 함 (스토어 제출 전 필수)
export const CONTACT_EMAIL = "nayoung22281@ajou.ac.kr";

// 12/10: 버그 · 문의 폼 (Tally) — 응답은 Tally 대시보드에서 봄. 숨은 칸 page · version · browser를 주소로 채워 보냄
export const BUG_REPORT_URL = "https://tally.so/r/Gez4dj";
