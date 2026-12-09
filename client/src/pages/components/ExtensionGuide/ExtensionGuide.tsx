// pages/components/ExtensionGuide/ExtensionGuide.tsx — 익스텐션 설치 안내 (12/7)
// Welcome 2단계 · /extension 페이지가 같이 씀 (여러 페이지가 쓰는 조각이라 pages/components)
// 스토어 승인 전: 수업용 zip 다운로드 + 개발자 모드 설치 5단계
// 스토어 승인 후: VITE_EXTENSION_STORE_URL만 넣으면 "Chrome에 추가" 버튼 하나로 바뀜 (코드 수정 X)
import { env } from "../../../config/env";
import { EXTENSION_VERSION, EXTENSION_ZIP_URL } from "../../../config/extension";
import styles from "./ExtensionGuide.module.css";

// 설치한 뒤 쓰는 법 (두 경우 공통)
// const USAGE = [ "…", "…", "…" ]; ← 12/9 주석: 글만 있으면 어디를 누르는지 헷갈려서 → 단계마다 예시 이미지(public/guide)를 붙임
// w: 화면에 보일 너비(px) = 이미지 원본 너비 ÷ 2.4 → 모든 캡처가 같은 배율이라 버튼 크기가 일관되게 보임 (12/9)
type Shot = { src: string; alt: string; w: number };
const USAGE: { text: string; shots?: Shot[] }[] = [
  { text: "유튜브에서 영어 자막이 있는 영상을 열어요" },
  {
    // text: "툴바의 SceneCard 아이콘 → 로그인 → ‘📝 문장 추출’", ← 12/9 주석: 그림 속 노란 번호와 맞춤
    text: "툴바의 SceneCard 아이콘 ③ → ‘구글로 로그인’ ④ (또는 이메일) → ‘📝 문장 추출’ ⑤",
    shots: [
      { src: "/guide/02-toolbar.webp", alt: "크롬 툴바 오른쪽의 노란 SceneCard 아이콘", w: 146 },
      { src: "/guide/03-login.webp", alt: "SceneCard 팝업의 로그인 화면 (구글 · 이메일)", w: 327 },
      { src: "/guide/04-extract.webp", alt: "로그인한 뒤 팝업의 ‘문장 추출’ 버튼", w: 330 },
    ],
  },
  {
    // text: "오른쪽 사이드바에서 문장 옆 ＋ → 다듬고 ‘저장’ → 웹 저장소에 모여요", ← 12/9 주석: 번호 추가
    text: "오른쪽 사이드바에서 문장 옆 ＋ ⑥ → 다듬고 ‘저장’ ⑦ → 웹 저장소에 모여요",
    shots: [
      { src: "/guide/05-sidebar.webp", alt: "유튜브 오른쪽 스크립트 사이드바: 문장마다 해석 · ＋ 버튼", w: 370 },
      { src: "/guide/06-editor.webp", alt: "카드 다듬기: 형광펜 · AI 해석 · 시작점과 끝점 · 저장", w: 370 },
    ],
  },
];

// 12/9: 예시 이미지 줄 (누르면 원본 크기로 새 탭)
function Shots({ shots }: { shots: Shot[] }) {
  return (
    <div className={styles.shots}>
      {shots.map((s) => (
        <a key={s.src} href={s.src} target="_blank" rel="noreferrer">
          <img className={styles.shot} src={s.src} alt={s.alt} width={s.w} loading="lazy" />
        </a>
      ))}
    </div>
  );
}

export function ExtensionGuide() {
  const store = env.extensionStoreUrl;

  return (
    <div className={styles.guide}>
      {/* 12/9: 폰으로 들어온 사람이 zip을 받으려다 헤매지 않게 → 맨 위에 먼저 알림 */}
      <p className={styles.pcOnly}>
        💻 익스텐션은 <strong>컴퓨터의 크롬</strong>에서만 쓸 수 있어요 · 폰에서는 저장한 카드를 복습할 수 있어요
      </p>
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
            <li>
              {/* 오른쪽 위 ‘개발자 모드’를 켜요 ← 12/9 주석: 그림 + 번호 */}
              오른쪽 위 ‘개발자 모드’ ①를 켜고, 왼쪽 위 ‘압축해제된 확장 프로그램을 로드합니다’ ②를 눌러요
              <Shots shots={[{ src: "/guide/00-devmode.webp", alt: "확장 프로그램 페이지: ① 개발자 모드 켜기 · ② 압축해제된 확장 프로그램을 로드합니다", w: 517 }]} />
            </li>
            <li>
              {/* ‘압축해제된 확장 프로그램을 로드합니다’ → 푼 폴더를 골라요 · 아래처럼 보이면 설치 완료 ← 12/9 주석: ②는 위 단계로 */}
              푼 폴더를 골라요 · 아래처럼 보이면 설치 완료
              <Shots shots={[{ src: "/guide/01-installed.webp", alt: "chrome://extensions에 설치된 SceneCard 카드 (켜짐)", w: 355 }]} />
            </li>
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
          {/* {USAGE.map((u) => <li key={u}>{u}</li>)} ← 12/9 주석: 이미지 추가 */}
          {USAGE.map((u) => (
            <li key={u.text}>
              {u.text}
              {u.shots && <Shots shots={u.shots} />}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
