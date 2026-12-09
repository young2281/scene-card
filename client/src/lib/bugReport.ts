// lib/bugReport.ts — 버그 · 문의 폼 주소 만들기 (12/10)
// Tally 숨은 칸(page · version · browser)을 주소 뒤 ?로 붙임 → 신고한 사람이 안 적어도 어디서 · 어떤 환경인지 알 수 있음
// 개인 정보는 안 넣음 (이메일 · 이름 X). browser는 기기 · 브라우저 종류 정도만 (userAgent 앞부분)
import { BUG_REPORT_URL, EXTENSION_VERSION } from "../config/extension";

export function bugReportUrl(page: string): string {
  const q = new URLSearchParams({
    page, // 어느 화면에서 눌렀는지 (예: /profile)
    version: EXTENSION_VERSION, // 지금 안내 중인 익스텐션 버전
    browser: navigator.userAgent.slice(0, 150), // 너무 길면 자름
  });
  return `${BUG_REPORT_URL}?${q.toString()}`;
}
