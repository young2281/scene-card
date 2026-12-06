// components/StreakHeatmap/StreakHeatmap.tsx — 프로필 "최근 N주 학습 기록": 일~토 × N주 달력 + 강도 범례. 데이터를 모름 → props로 받음
import styles from "./StreakHeatmap.module.css";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const LEVEL_LABELS = ["없음", "조금", "보통", "많음"];

// 달력 한 칸 (서버 ProfileStats.heatmap 한 줄과 같은 모양)
export type HeatCell = { date: string; label: string; cards: number; intensity: number; today?: true; future?: true };

export function StreakHeatmap({ heatmap }: { heatmap: HeatCell[] }) {
  const weeks = Math.ceil(heatmap.length / 7); // 21칸 → 3주
  const past = heatmap.filter((c) => !c.future);
  const activeDays = past.filter((c) => c.intensity > 0).length;
  const totalCards = past.reduce((sum, c) => sum + c.cards, 0);
  const avgCards = activeDays ? Math.round(totalCards / activeDays) : 0; // 복습한 날만 평균

  return (
    <section className={styles.card}>
      <div className={styles.left}>
        <h2 className={styles.title}>최근 {weeks}주 학습 기록</h2>
        <span className={styles.sub}>
          {weeks}주 동안 {activeDays}일 복습했어요
        </span>
        <div className={styles.avg}>
          <span className={styles.avgLabel}>복습한 날 하루 평균</span>
          <span className={styles.avgNum}>{avgCards}</span>
          <span className={styles.avgUnit}>장</span>
        </div>
        <span className={styles.total}>
          {weeks}주 동안 총 {totalCards}장 복습
        </span>
        <div className={styles.legend}>
          {LEVEL_LABELS.map((label, i) => (
            <span key={label} className={styles.legendItem}>
              <span className={`${styles.dot} ${styles[`i${i}`]}`} />
              {label}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.cal} role="img" aria-label={`최근 ${weeks}주 복습 기록`}>
        <div className={styles.weekdays}>
          {WEEKDAYS.map((d) => (
            <span key={d} className={styles.weekday}>
              {d}
            </span>
          ))}
        </div>
        <div className={styles.grid}>
          {heatmap.map((cell) => {
            const cls = [styles.cell, cell.future ? styles.future : styles[`i${cell.intensity}`]];
            if (cell.today) cls.push(styles.today);
            return (
              <span key={cell.date} className={cls.join(" ")} title={`${cell.date} · ${cell.cards}장`}>
                {cell.label}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
