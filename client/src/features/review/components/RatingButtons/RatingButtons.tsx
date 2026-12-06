// features/review/components/RatingButtons/RatingButtons.tsx — 모름 · 헷갈림 · 기억함 버튼 3개 (+ 버튼 아래 "N일 뒤")
import type { Rating, ReviewCard } from "../../types";
import styles from "./RatingButtons.module.css";

const BUTTONS: { rating: Rating; label: string; tone: string }[] = [
  { rating: 1, label: "모름", tone: styles.again },
  { rating: 2, label: "헷갈림", tone: styles.hard },
  { rating: 3, label: "기억함", tone: styles.good },
];

// 1 → "내일", 3 → "3일 뒤" (없으면 빈 글자)
export const daysLater = (d?: number | null) => (d == null ? "" : d === 1 ? "내일" : `${d}일 뒤`);

type Props = {
  nextDays?: ReviewCard["nextDays"]; // [모름, 헷갈림, 기억함] 누르면 며칠 뒤. 없으면 안 보임 (덱 학습)
  onRate: (rating: Rating) => void;
};

export function RatingButtons({ nextDays, onRate }: Props) {
  return (
    <div className={styles.grades}>
      {BUTTONS.map((b) => (
        <button key={b.rating} type="button" className={`${styles.grade} ${b.tone}`} onClick={() => onRate(b.rating)}>
          <span className={styles.gradeLabel}>{b.label}</span>
          <span className={styles.gradeNext}>{daysLater(nextDays?.[b.rating - 1])}</span>
        </button>
      ))}
    </div>
  );
}
