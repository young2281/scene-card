// pages/NotFoundPage/NotFoundPage.tsx — 없는 주소로 들어왔을 때 (router의 path: "*")
import { Link } from "react-router";
import styles from "./NotFoundPage.module.css";

export function NotFoundPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>페이지를 찾을 수 없어요</h1>
      <p className={styles.sub}>주소가 바뀌었거나 지워진 페이지예요.</p>
      <Link to="/" className={styles.home}>
        홈으로
      </Link>
    </div>
  );
}
