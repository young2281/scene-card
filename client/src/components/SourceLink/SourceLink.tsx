// components/SourceLink/SourceLink.tsx — 유튜브 원본 영상 링크 (12/8, 공용: 데이터 모름 → videoId · 시각만 받음)
// 누르면 새 탭으로 그 장면 시각부터 유튜브가 열림. 장면 칸(SceneTile) · 재생 모달(ScenePlayer source)에서 씀
// 주의: <a>라서 다른 <Link>(=<a>) 안에 넣으면 안 됨 (a 안에 a는 HTML에서 금지)
import { youtubeLink } from "../../lib/youtube";
import styles from "./SourceLink.module.css";

type Props = {
  videoId: string; // 유튜브 영상 id
  start?: number; // 이 초부터 (소수는 버림 · youtubeLink가 처리)
  label?: string; // 보이는 글자 (12/8: 기본 "YouTube 원본" · 이전 "출처")
};

export function SourceLink({ videoId, start = 0, label = "YouTube 원본" }: Props) {
  return (
    <a
      className={styles.source}
      href={youtubeLink(videoId, start)}
      target="_blank" // 새 탭 (지금 보던 화면은 그대로)
      rel="noopener noreferrer" // 새 탭이 이 창을 건드리지 못하게
      title="유튜브 원본 영상 보기 (새 탭)"
      aria-label="유튜브 원본 영상 새 탭으로 열기"
    >
      {label} ↗
    </a>
  );
}
