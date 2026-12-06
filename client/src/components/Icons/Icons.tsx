// components/Icons/Icons.tsx — 여러 화면이 같이 쓰는 작은 SVG 아이콘 (글자 ＋ · ▶ 대신 써서 크기 · 굵기를 맞춤)
type Props = { size?: number };

// ＋ (새 덱 · 덱에 넣기 · 카드 담기)
export function PlusIcon({ size = 16 }: Props) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

// ‹ (뒤로 가기)
export function BackIcon({ size = 20 }: Props) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}
