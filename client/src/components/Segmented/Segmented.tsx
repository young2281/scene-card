// components/Segmented/Segmented.tsx — 알약 모양 토글 묶음 (12/6, 내 저장소 "전체 · 내가 만든 덱 · 저장한 덱" 모양을 공용으로)
// 데이터를 모름: 고를 항목 · 지금 값 · 바뀔 때 할 일만 받음
// 쓰는 곳: 내 저장소 덱 종류 · 홈 주제 필터
import { useRef } from "react";
import { useScrollEdges } from "../HScroll"; // 12/7: 덱 줄과 같은 잘림 계산
import styles from "./Segmented.module.css";

type Option<T extends string> = { value: T; label: string };
type Props<T extends string> = {
  options: Option<T>[]; // 버튼들 (순서대로)
  value: T; // 지금 고른 값
  onChange: (value: T) => void;
  label: string; // 묶음 이름 (화면엔 안 보이고 스크린 리더가 읽음)
  className?: string; // 바깥 여백 등 놓이는 자리는 쓰는 쪽에서
  scroll?: boolean; // 12/7: 한 줄로 두고 넘치면 옆으로 밀어서 봄 (홈 주제 칩 줄). 기본은 줄바꿈 그대로
};

export function Segmented<T extends string>({ options, value, onChange, label, className, scroll = false }: Props<T>) {
  // 기본 모양 + (scroll이면 한 줄 스크롤) + (쓰는 쪽 클래스)
  // const cls = [styles.group, scroll && styles.scroll, className].filter(Boolean).join(" "); ← 12/7 주석: scroll이면 바깥 틀에 className
  const ref = useRef<HTMLDivElement>(null);
  const cut = useScrollEdges(ref, [options.length, scroll]); // 잘린 쪽에만 그림자 (scroll 아니면 안 그림)
  const group = (
    // <div className={className ? `${styles.group} ${className}` : styles.group} role="group" aria-label={label}> ← 12/7 주석: scroll 옵션 추가
    <div
      ref={ref}
      className={scroll ? `${styles.group} ${styles.scroll}` : className ? `${styles.group} ${className}` : styles.group}
      role="group"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value} // 눌린 상태를 스크린 리더에도 알림
          className={value === o.value ? `${styles.item} ${styles.on}` : styles.item}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
  if (!scroll) return group; // 기본(내 저장소 등): 지금까지와 똑같음
  // scroll: 그림자가 스크롤과 같이 움직이지 않게 바깥 틀에 겹쳐 둠 (HScroll .wrap · .shade와 같은 방식)
  return (
    <div className={className ? `${styles.scrollWrap} ${className}` : styles.scrollWrap}>
      {group}
      {/* 12/8: 칩 끝이 맞으면 둥글게 ( ) · 칩 중간이 잘렸으면 일자 | */}
      {scroll && cut.left && <span className={cut.leftFlush ? `${styles.shade} ${styles.shadeLeft} ${styles.round}` : `${styles.shade} ${styles.shadeLeft}`} aria-hidden="true" />}
      {scroll && cut.right && <span className={cut.rightFlush ? `${styles.shade} ${styles.shadeRight} ${styles.round}` : `${styles.shade} ${styles.shadeRight}`} aria-hidden="true" />}
    </div>
  );
}
