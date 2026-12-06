// components/BackLink/BackLink.tsx — 덱 화면 맨 위 ‹ 버튼 (글자 없이 아이콘만, 어디로 가는지는 label로 읽어 줌)
import { Link } from "react-router";
import { BackIcon } from "../Icons";
import styles from "./BackLink.module.css";

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className={styles.back} aria-label={`${label}(으)로 돌아가기`} title={`${label}(으)로 돌아가기`}>
      <BackIcon />
    </Link>
  );
}
