// pages/components/ExtensionGuide/ExtensionGuide.tsx — 익스텐션 설치 안내 (12/7)
// Welcome 2단계 · /extension 페이지가 같이 씀 (여러 페이지가 쓰는 조각이라 pages/components)
// 스토어 승인 전: 수업용 zip 다운로드 + 개발자 모드 설치 5단계
// 스토어 승인 후: VITE_EXTENSION_STORE_URL만 넣으면 "Chrome에 추가" 버튼 하나로 바뀜 (코드 수정 X)
import { env } from "../../../config/env";
import { EXTENSION_VERSION, EXTENSION_ZIP_URL } from "../../../config/extension";
import styles from "./ExtensionGuide.module.css";

// 설치한 뒤 쓰는 법 (두 경우 공통)
const USAGE = [
  "유튜브에서 영어 자막이 있는 영상을 열어요",
  "툴바의 SceneCard 아이콘 → 로그인 → ‘📝 문장 추출’",
  "오른쪽 사이드바에서 문장 옆 ＋ → 다듬고 ‘저장’ → 웹 저장소에 모여요",
];

export function ExtensionGuide() {
  const store = env.extensionStoreUrl;

  return (
    <div className={styles.guide}>
      {store ? (
        <section className={styles.block}>
          <h3 className={styles.title}>설치</h3>
          <a className={styles.primary} href={store} target="_blank" rel="noreferrer">
            Chrome에 추가하기 ↗
          </a>
          <p className={styles.note}>크롬 웹스토어에서 ‘Chrome에 추가’를 누르면 끝나요 · 업데이트는 자동이에요</p>
        </section>
      ) : (
        <section className={styles.block}>
          <h3 className={styles.title}>설치 (크롬 · 수업용 버전 {EXTENSION_VERSION})</h3>
          <a className={styles.primary} href={EXTENSION_ZIP_URL} download>
            ⬇ 익스텐션 zip 받기
          </a>
          <ol className={styles.steps}>
            <li>받은 zip 파일의 압축을 풀어요 (폴더는 지우지 말고 그대로 두세요)</li>
            <li>
              크롬 주소창에 <code>chrome://extensions</code> 를 입력해요
            </li>
            <li>오른쪽 위 ‘개발자 모드’를 켜요</li>
            <li>‘압축해제된 확장 프로그램을 로드합니다’ → 푼 폴더를 골라요</li>
            <li>열려 있던 유튜브 탭은 새로고침해요</li>
          </ol>
          <p className={styles.note}>
            새 버전이 나오면 zip을 다시 받아 같은 자리에 덮어쓰고, <code>chrome://extensions</code>에서 ↻(새로고침)를 눌러요 ·
            개발자 모드 경고가 떠도 정상이에요
          </p>
        </section>
      )}

      <section className={styles.block}>
        <h3 className={styles.title}>쓰는 법</h3>
        <ol className={styles.steps}>
          {USAGE.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}
