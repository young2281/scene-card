// pages/PrivacyPage/PrivacyPage.tsx — /privacy 개인정보처리방침 (로그인 없이 열림, 12/7)
// 크롬 웹스토어 제출 · 유튜브 API 정책에 필요 (무엇을 모으고, 어디에 보내고, 어떻게 지우는지)
// ⚠️ 기능이 바뀌면(새로 모으는 정보, 새 외부 서비스) 여기도 같이 고쳐야 함
import { CONTACT_EMAIL } from "../../config/extension";
import styles from "../components/InfoPage.module.css";

const UPDATED = "2026년 12월 7일";

export function PrivacyPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>개인정보처리방침</h1>
      <p className={styles.small}>시행일 {UPDATED} · SceneCard (웹 서비스 수업 프로젝트)</p>

      <div className={styles.card}>
        <section className={styles.section}>
          <h2 className={styles.h2}>1. 모으는 정보</h2>
          <ul className={styles.list}>
            {/* <li>계정: … (이메일 가입, 또는 구글 · 네이버 로그인 때 받은 정보)</li> ← 12/9 주석: 네이버 로그인은 아직 구현 안 됨 */}
            <li>계정: 이메일, 이름, 프로필 사진 (로그인할 때 받은 정보)</li>
            <li>학습 기록: 저장한 카드(유튜브 영상 ID, 구간 시간, 영어 문장, 해석, 메모), 덱, 복습 기록과 설정</li>
            <li>
              익스텐션: 로그인 상태를 유지하는 토큰을 브라우저 저장소에 보관해요. 자막은 사용자가 ‘문장 추출’을 누른 영상에서만 읽고, ‘저장’을 누른
              문장만 서버로 보내요. 시청 기록이나 방문한 사이트는 모으지 않아요.
            </li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2 className={styles.h2}>2. 쓰는 곳</h2>
          <p className={styles.text}>카드 저장 · 복습 일정 계산 · 덱 공유 · 로그인 유지에만 써요. 광고, 판매, 추적에는 쓰지 않아요.</p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.h2}>3. 함께 쓰는 외부 서비스</h2>
          <ul className={styles.list}>
            <li>Supabase: 계정 · 데이터 저장, 로그인</li>
            <li>Render: API 서버 · Vercel: 웹사이트</li>
            <li>Google Cloud Translation · Google Gemini: 해석을 누른 문장 텍스트만 보내요 (계정 정보는 보내지 않음)</li>
            <li>
              YouTube 플레이어: 카드의 장면을 재생할 때 YouTube 임베드 플레이어를 써요. 재생에는{" "}
              <a className={styles.link} href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
                YouTube 서비스 약관
              </a>
              과{" "}
              <a className={styles.link} href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
                Google 개인정보처리방침
              </a>
              이 적용돼요.
            </li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2 className={styles.h2}>4. 다른 사람에게 보이는 정보</h2>
          <p className={styles.text}>덱을 공개로 바꾸면 덱 제목 · 설명 · 카드 문장과 내 이름 · 프로필 사진이 다른 사용자에게 보여요. 비공개 덱은 나만 봐요.</p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.h2}>5. 보관과 삭제</h2>
          <p className={styles.text}>
            프로필의 ‘회원 탈퇴’를 누르면 계정과 카드 · 덱 · 복습 기록, 프로필 사진 · 덱 표지가 바로 삭제돼요. 다른 사용자가 저장해 간 카드 복사본은 그 사용자의 것이라 남아요 (메모는 복사되지 않아요).
            {/* ← 12/9 이전: 계정이 바로 비활성화돼요. 카드 · 덱까지 완전히 지우고 싶으면 아래 메일로 요청해 주세요. 확인 후 지워 드려요. */}
            익스텐션 로그인 정보는 익스텐션의 ‘로그아웃’이나 익스텐션 삭제로 바로 지워져요.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.h2}>6. 문의</h2>
          <p className={styles.text}>{CONTACT_EMAIL || "문의 메일 준비 중"}</p>
        </section>
      </div>
    </div>
  );
}
