import styles from './Loading.module.css';

/** 빙글빙글 도는 표시만 (버튼 안 같은 곳에서 쓰기) */
export function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

interface Props {
  label?: string;
  /** page: 화면 가운데 · inline: 글 사이 · pill: 화면 아래에 뜨는 작은 알림 */
  variant?: 'page' | 'inline' | 'pill';
}

/** 서버를 기다리는 동안 보여주는 로딩 표시 (스크린리더에도 "불러오는 중"이라고 알려줘요) */
export default function Loading({ label = '불러오는 중…', variant = 'page' }: Props) {
  return (
    <div className={styles[variant]} role="status" aria-live="polite">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}
