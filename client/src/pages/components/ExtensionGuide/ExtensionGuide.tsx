// pages/components/ExtensionGuide/ExtensionGuide.tsx — 익스텐션 설치 · 사용법 (12/7, 12/10 단계 탭으로 다시 짬)
// /extension 페이지 · 가입 직후 Welcome 2단계가 같이 씀 (여러 페이지가 쓰는 조각이라 pages/components)
// 12/10: 한 페이지에 길게 늘어놓던 것 → 단계 탭 [설치 · 시작하기 · 사이드바 쓰는 법 · 복습]으로 필요한 것만 보이게
//   urlStep이면 지금 단계를 주소(?step=)에 남김 → "사용법만" 링크로 줄 수 있음 (/extension?step=sidebar)
//   그림은 설명 바로 아래 한 장씩 · 빨간 틀 (예전 노란 틀 · 번호 배지는 12/10에 빼고 다시 만듦)
// 스토어 승인 전: 수업용 zip + 개발자 모드 설치 / 승인 후: VITE_EXTENSION_STORE_URL만 넣으면 "Chrome에 추가" 버튼 (코드 수정 X)
// 예전 코드(한 페이지 목록 · USAGE · Shots)는 12/10에 이 구조로 바꿈 — git 기록 16d657f 참고
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Segmented } from "../../../components/Segmented";
import { env } from "../../../config/env";
import { EXTENSION_VERSION, EXTENSION_ZIP_URL } from "../../../config/extension";
import { SIDEBAR_EXTRA, SIDEBAR_IMGS, SIDEBAR_ITEMS, SIDEBAR_STAGE_HEIGHT, type GuideImg } from "./sidebarGuide";
import styles from "./ExtensionGuide.module.css";

export type GuideStep = "install" | "start" | "sidebar" | "review";
const STEPS: { value: GuideStep; label: string }[] = [
  { value: "install", label: "1 설치" },
  { value: "start", label: "2 시작하기" },
  { value: "sidebar", label: "3 사이드바 쓰는 법" },
  { value: "review", label: "4 복습" },
];
const isStep = (v: string | null): v is GuideStep => STEPS.some((s) => s.value === v);

// 그림 한 장: 같은 연회색 틀 안 가운데 (그림 크기가 달라도 줄이 가지런) · 누르면 원본 크기로 새 탭
// w = 화면 너비(px) = 원본 너비 ÷ 2.4 → 모든 캡처가 같은 배율이라 버튼 크기가 일관됨 (12/9)
type Shot = { src: string; alt: string; w: number };
function ShotFrame({ shot }: { shot: Shot }) {
  return (
    <a className={styles.frame} href={shot.src} target="_blank" rel="noreferrer">
      <img className={styles.shot} src={shot.src} alt={shot.alt} width={shot.w} loading="lazy" />
    </a>
  );
}

// 1 설치
function InstallStep() {
  const store = env.extensionStoreUrl;
  if (store)
    return (
      <>
        <a className={styles.primary} href={store} target="_blank" rel="noreferrer">
          Chrome에 추가하기 ↗
        </a>
        <p className={styles.note}>크롬 웹스토어에서 ‘Chrome에 추가’를 누르면 끝나요 · 업데이트는 자동이에요</p>
      </>
    );
  return (
    <>
      <p className={styles.sub}>크롬 · 수업용 버전 {EXTENSION_VERSION}</p>
      <a className={styles.primary} href={EXTENSION_ZIP_URL} download>
        ⬇ 익스텐션 zip 받기
      </a>
      <ol className={styles.steps}>
        <li>받은 zip 파일의 압축을 풀어요 (폴더는 지우지 말고 그대로 두세요)</li>
        <li>
          크롬 주소창에 <code>chrome://extensions</code> 를 직접 입력해요 (링크로는 안 열려요)
        </li>
        <li>
          오른쪽 위 ‘개발자 모드’를 켜고, 왼쪽 위 ‘압축해제된 확장 프로그램 로드’를 눌러요
          <ShotFrame shot={{ src: "/guide/00-devmode.webp", alt: "확장 프로그램 페이지: 개발자 모드 켜기 · 압축해제된 확장 프로그램 로드", w: 517 }} />
        </li>
        <li>
          푼 폴더를 골라요 · 아래처럼 켜져 있으면 설치 완료
          <ShotFrame shot={{ src: "/guide/01-installed.webp", alt: "확장 프로그램 페이지에 설치된 SceneCard 카드 (켜짐)", w: 355 }} />
        </li>
        <li>열려 있던 유튜브 탭은 새로고침해요</li>
      </ol>
      <p className={styles.note}>
        새 버전이 나오면 zip을 다시 받아 같은 자리에 덮어쓰고, <code>chrome://extensions</code>에서 ↻(새로고침)를 눌러요 · 개발자 모드
        경고가 떠도 정상이에요
      </p>
    </>
  );
}

// 2 시작하기
function StartStep() {
  return (
    <ol className={styles.steps}>
      <li>유튜브에서 영어 자막이 있는 영상을 열어요</li>
      <li>
        툴바의 SceneCard 아이콘을 눌러요
        <ShotFrame shot={{ src: "/guide/02-toolbar.webp", alt: "크롬 툴바 오른쪽의 노란 SceneCard 아이콘", w: 146 }} />
      </li>
      <li>
        ‘구글로 로그인’ 또는 이메일로 로그인해요 · 한 번만 하면 돼요
        <ShotFrame shot={{ src: "/guide/03-login.webp", alt: "SceneCard 팝업의 로그인 화면 (구글 · 이메일)", w: 327 }} />
      </li>
      <li>
        ‘📝 문장 추출’을 누르면 오른쪽에 스크립트 사이드바가 열려요
        <ShotFrame shot={{ src: "/guide/04-extract.webp", alt: "로그인한 뒤 팝업의 ‘문장 추출’ 버튼", w: 330 }} />
      </li>
    </ol>
  );
}

// 3 사이드바 쓰는 법: 그림 두 장(덱 고르기 · 카드 다듬기) 위에 빨간 틀 + 번호, 설명은 옆(넓을 때) · 아래(좁을 때)
function SidebarStep() {
  const pic = (img: GuideImg) => (
    <div className={styles.pic}>
      <img src={SIDEBAR_IMGS[img].src} alt={SIDEBAR_IMGS[img].alt} loading="lazy" />
      {SIDEBAR_ITEMS.filter((it) => it.img === img).flatMap((it) =>
        it.boxes.map(([l, t, w, h], j) => (
          <span key={`${it.n}-${j}`} className={styles.box} style={{ left: `${l}%`, top: `${t}%`, width: `${w}%`, height: `${h}%` }} aria-hidden="true">
            {j === 0 && <span className={it.badgeBelow ? `${styles.badge} ${styles.badgeBelow}` : styles.badge}>{it.n}</span>}
          </span>
        )),
      )}
    </div>
  );
  return (
    <>
      <p className={styles.sub}>문장 옆 ＋를 누르면 아래에 카드 다듬기가 열려요 · ‘저장’을 누르기 전에는 서버에 안 가요</p>
      {/* stage = 너비를 재는 틀(container), layout = 그 너비에 따라 옆/아래 배치 (container 자신은 @container로 못 꾸밈) */}
      <div className={styles.stage} style={{ ["--stage-h" as string]: `${SIDEBAR_STAGE_HEIGHT}px` }}>
        <div className={styles.layout}>
          <div className={styles.pics}>
            {pic("deck")}
            {pic("editor")}
          </div>
          <ol className={styles.labels}>
            {SIDEBAR_ITEMS.map((it) => (
              <li key={it.n} className={styles.label} style={{ ["--top" as string]: `${it.labelTop}px` }}>
                <span className={styles.num}>{it.n}</span>
                <span>
                  <b>{it.name}</b> {it.desc}
                  {it.extra && (
                    <img className={styles.inset} src={SIDEBAR_EXTRA[it.extra].src} alt={SIDEBAR_EXTRA[it.extra].alt} width={SIDEBAR_EXTRA[it.extra].w} loading="lazy" />
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </>
  );
}

// 4 복습
function ReviewStep() {
  return (
    <ol className={styles.steps}>
      <li>저장한 카드는 웹 ‘내 저장소’에 모여요 · 덱을 만들어 정리할 수 있어요</li>
      <li>‘복습’에서 그 장면을 다시 보며 외워요 · 폰에서도 돼요</li>
      <li>형광펜으로 칠한 표현은 ‘단어장’에 모여요</li>
    </ol>
  );
}

type Props = { urlStep?: boolean }; // true면 지금 단계를 주소 ?step=에 남김 (/extension 페이지)

export function ExtensionGuide({ urlStep = false }: Props) {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get("step");
  const [localStep, setLocalStep] = useState<GuideStep>("install");
  const step: GuideStep = urlStep && isStep(fromUrl) ? fromUrl : localStep;
  const go = (s: GuideStep) => {
    setLocalStep(s);
    if (urlStep) setParams((p) => { p.set("step", s); return p; }, { replace: true }); // 뒤로가기 기록은 안 쌓음
  };
  const i = STEPS.findIndex((s) => s.value === step);
  const prev = STEPS[i - 1];
  const next = STEPS[i + 1];

  return (
    <div className={styles.guide}>
      {/* 12/9: 폰으로 들어온 사람이 zip을 받으려다 헤매지 않게 → 맨 위에 먼저 알림 */}
      <p className={styles.pcOnly}>
        💻 익스텐션은 <strong>컴퓨터의 크롬</strong>에서만 쓸 수 있어요 · 폰에서는 저장한 카드를 복습할 수 있어요
      </p>
      <Segmented options={STEPS} value={step} onChange={go} label="안내 단계" scroll />
      <section className={styles.block} aria-label={STEPS[i].label}>
        {step === "install" && <InstallStep />}
        {step === "start" && <StartStep />}
        {step === "sidebar" && <SidebarStep />}
        {step === "review" && <ReviewStep />}
      </section>
      <div className={styles.nav}>
        {prev ? (
          <button type="button" className={styles.navBtn} onClick={() => go(prev.value)}>
            ← {prev.label.slice(2)}
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button type="button" className={`${styles.navBtn} ${styles.navNext}`} onClick={() => go(next.value)}>
            다음: {next.label.slice(2)} →
          </button>
        )}
      </div>
    </div>
  );
}
