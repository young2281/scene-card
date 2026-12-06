import styles from './Loading.module.css';

/** 빙글빙글 도는 표시만 (버튼 안 같은 곳에서 쓰기) */
export function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

interface Props {
  label?: string;
  /** page: 화면 가운데 · inline: 글 사이 · pill: 화면 아래에 뜨는 작은 알림 · overlay: 화면 전체를 덮고 가운데 흰 카드 (저장 중) */
  variant?: 'page' | 'inline' | 'pill' | 'overlay';
}

/** 서버를 기다리는 동안 보여주는 로딩 표시 (스크린리더에도 "불러오는 중"이라고 알려줘요) */
export function Loading({ label = '불러오는 중…', variant = 'page' }: Props) {
  const body = (
    <div className={styles[variant === 'overlay' ? 'card' : variant]} role="status" aria-live="polite">
      <Spinner />
      <span>{label}</span>
    </div>
  );
  // overlay: 뒤 화면을 흐리게 덮고(클릭 막음) 그 위에 흰 카드 → 글씨가 뒤 글씨와 겹쳐 보이지 않음
  return variant === 'overlay' ? <div className={styles.overlay}>{body}</div> : body;
}

export default Loading; // 스토리 파일이 default로 불러서 남겨 둠
