// pages/ExtensionPage/ExtensionPage.tsx — /extension 익스텐션 소개 · 설치 안내 (로그인 없이 열림, 12/7)
// 수업 · 공유할 때 이 주소 하나만 주면 됨. 설치 방법은 ExtensionGuide가 zip / 웹스토어 중 알맞게 보여 줌
import { Link } from "react-router";
import { ExtensionGuide } from "../components/ExtensionGuide";
import styles from "../components/InfoPage.module.css";

export function ExtensionPage() {
  return (
    // <div className={styles.page}> ← 12/10: 사이드바 그림 옆 설명 자리로 조금 넓게
    <div className={`${styles.page} ${styles.pageWide}`}>
      <h1 className={styles.title}>SceneCard 익스텐션</h1>
      <p className={styles.lead}>
        유튜브 영상을 보다가 마음에 드는 영어 문장을 장면째로 저장해요. 저장한 카드는 웹의 내 저장소에 모이고, 복습할 때 그 장면이 다시 재생돼요.
      </p>
      <div className={styles.card}>
        {/* 12/10 urlStep: ?step=sidebar 같은 주소로 바로 그 단계 */}
        <ExtensionGuide urlStep />
      </div>
      <p className={styles.small}>
        익스텐션은 사용자가 ‘문장 추출’을 누른 영상의 자막만 읽고, ‘저장’을 누른 문장만 서버에 보내요 ·{" "}
        <Link to="/privacy" className={styles.link}>
          개인정보처리방침
        </Link>
      </p>
    </div>
  );
}
