// components/Avatar/Avatar.tsx — 동그란 프로필 사진 (12/6). 데이터를 모름: 이름 · 사진 주소만 받음
// 사진이 없거나 못 불러오면 이름 첫 글자를 대신 보여 줌 (자리 크기는 같아서 화면이 안 밀림)
// 쓰는 곳: 공개 덱 타일 · 검색 결과 · 공유 덱 페이지의 "만든 사람" 이름 왼쪽
import { useState } from "react";
import styles from "./Avatar.module.css";

type Props = {
  name: string; // 첫 글자 대체 · 접근성 이름에 씀
  src?: string | null; // 프로필 사진 URL (없으면 '' 또는 null)
  size?: number; // 지름 px (기본 20)
};

export function Avatar({ name, src, size = 20 }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null); // 불러오기 실패한 주소 (주소가 바뀌면 다시 시도)
  const box = { width: size, height: size, fontSize: Math.round(size * 0.5) };

  if (src && src !== failedSrc) {
    return (
      <img
        className={styles.avatar}
        style={box}
        src={src}
        alt="" // 옆에 이름 글자가 있어서 사진은 꾸밈으로 둠
        loading="lazy" // 목록에서 화면에 보일 때만 내려받음
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span className={`${styles.avatar} ${styles.letter}`} style={box} aria-hidden="true">
      {(name.trim() || "·").charAt(0).toUpperCase()}
    </span>
  );
}
