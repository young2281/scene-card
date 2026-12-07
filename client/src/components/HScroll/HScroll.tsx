// components/HScroll — 한 줄 가로 스크롤 (12/7: 홈 덱 섹션)
// 칸 너비는 영상 기준 너비(--player-w)로 고정 · 옆으로 넘치면 스크롤
// 12/7 B안: 잘린 쪽(오른쪽 / 스크롤했으면 왼쪽)에만 얇은 회색 그림자 한 줄 + 화살표 버튼 (누르면 한 칸씩 넘어감)
//   12/7 다듬기: 화살표는 원 없이 흰 꺾쇠 + 검은 테두리 · 그림자는 덱 칸의 평평한 옆면 높이만 · 아래 스크롤바 숨김
//   (처음엔 mask-image로 잘린 쪽을 투명하게 했는데, 흰 카드 · 사진이 빛바래 눈부셔서 바꿈)
// import { Children, useEffect, useRef, useState, type ReactNode } from "react"; ← 12/7 주석: 잘림 계산을 useScrollEdges로 뺌
import { Children, useRef, type ReactNode } from "react";
import { useScrollEdges } from "./useScrollEdges";
import styles from "./HScroll.module.css";

export function HScroll({ children, label }: { children: ReactNode; label?: string }) {
  const ref = useRef<HTMLDivElement>(null); // 실제로 가로 스크롤되는 줄
  const count = Children.count(children); // 칸 수가 바뀌면 다시 계산 (주제 필터를 바꿀 때 등)
  const cut = useScrollEdges(ref, [count]); // 12/7: 왼쪽 · 오른쪽이 잘려 있는지 (계산은 useScrollEdges.ts로 옮김 · 동작 같음)

  // 화살표: 칸 하나(첫 칸 너비 + 칸 사이 간격)만큼 부드럽게 넘김
  function step(dir: 1 | -1) {
    const el = ref.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    el.scrollBy({ left: dir * (first.offsetWidth + gap), behavior: "smooth" });
  }

  return (
    <div className={styles.wrap}>
      <div ref={ref} className={styles.row} role="list" aria-label={label}>
        {Children.map(children, (child) => (
          <div className={styles.cell} role="listitem">
            {child}
          </div>
        ))}
      </div>
      {/* 잘린 쪽에만: 그림자 선(눌리지 않음) + 화살표 버튼 */}
      {cut.left && (
        <>
          {/* 12/8: 칸 끝이 맞으면 둥글게 ( · 칸 중간이 잘렸으면 일자 | */}
          <span className={cut.leftFlush ? `${styles.shade} ${styles.shadeLeft} ${styles.round}` : `${styles.shade} ${styles.shadeLeft}`} aria-hidden="true" />
          <button type="button" className={`${styles.arrow} ${styles.arrowLeft}`} aria-label={`${label ?? ""} 이전`} onClick={() => step(-1)}>
            {/* 12/7: 글자 ‹ → 얇은 꺾쇠 아이콘 */}
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" stroke="rgba(20, 24, 32, 0.85)" strokeWidth="5" /> {/* 아래: 검은 테두리 (굵게) */}
              <path d="M15 6l-6 6 6 6" stroke="#ffffff" strokeWidth="2.6" /> {/* 위: 흰 꺾쇠 */}
            </svg>
          </button>
        </>
      )}
      {cut.right && (
        <>
          <span className={cut.rightFlush ? `${styles.shade} ${styles.shadeRight} ${styles.round}` : `${styles.shade} ${styles.shadeRight}`} aria-hidden="true" />
          <button type="button" className={`${styles.arrow} ${styles.arrowRight}`} aria-label={`${label ?? ""} 다음`} onClick={() => step(1)}>
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6l6 6-6 6" stroke="rgba(20, 24, 32, 0.85)" strokeWidth="5" /> {/* 아래: 검은 테두리 (굵게) */}
              <path d="M9 6l6 6-6 6" stroke="#ffffff" strokeWidth="2.6" /> {/* 위: 흰 꺾쇠 */}
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
