// components/Segmented/Segmented.tsx — 알약 모양 토글 묶음 (12/6, 내 저장소 "전체 · 내가 만든 덱 · 저장한 덱" 모양을 공용으로)
// 데이터를 모름: 고를 항목 · 지금 값 · 바뀔 때 할 일만 받음
// 쓰는 곳: 내 저장소 덱 종류 · 홈 주제 필터
import styles from "./Segmented.module.css";

type Option<T extends string> = { value: T; label: string };
type Props<T extends string> = {
  options: Option<T>[]; // 버튼들 (순서대로)
  value: T; // 지금 고른 값
  onChange: (value: T) => void;
  label: string; // 묶음 이름 (화면엔 안 보이고 스크린 리더가 읽음)
  className?: string; // 바깥 여백 등 놓이는 자리는 쓰는 쪽에서
};

export function Segmented<T extends string>({ options, value, onChange, label, className }: Props<T>) {
  return (
    <div className={className ? `${styles.group} ${className}` : styles.group} role="group" aria-label={label}>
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
}
