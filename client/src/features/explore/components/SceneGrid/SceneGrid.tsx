// features/explore/components/SceneGrid/SceneGrid.tsx — 장면 둘러보기 그리드 (12/6)
// 불러오기: 처음 12개 → 바닥 근처에 오면 다음 12개 (무한 스크롤). 200개마다 멈추고 "더 보기" 버튼
// 재생: 한 번에 한 칸만. 마우스는 올리고 0.3초 뒤 무음 재생, 키보드 포커스도 0.3초 뒤, Esc는 멈춤, 폰은 ▶ 버튼
// ＋/✓ 버튼(action)과 덱 화면에 넘길 state(linkState)는 페이지가 정함
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useScenes } from "../../hooks/useScenes";
import type { SceneItem } from "../../types";
import { SceneTile, SceneTileSkeleton } from "../SceneTile";
import styles from "./SceneGrid.module.css";

const HOVER_MS = 300; // 이만큼 머물러야 재생 (스쳐 지나갈 때 재생 안 되게)
const AUTO_LIMIT = 200; // 이만큼 쌓이면 자동 불러오기 멈춤 → "더 보기"
const SLOW_MS = 10_000; // 첫 요청이 이보다 오래 걸리면 "서버 깨우는 중" (Render 무료는 잠들면 30초+)

type Props = {
  category: string; // "" = 전체
  viewer: string | null; // 로그인한 사람 id (내 카드가 빠져서 결과가 다름 → 캐시를 나눔)
  action?: (scene: SceneItem) => ReactNode;
  linkState?: unknown;
};

export function SceneGrid({ category, viewer, action, linkState }: Props) {
  const q = useScenes(category, viewer);
  const [playing, setPlaying] = useState<number | null>(null); // 재생 중인 카드 id
  const [muted, setMuted] = useState(true); // 🔈를 한 번 누르면 이 그리드에선 계속 소리 켬
  const [failed, setFailed] = useState<Map<number, string>>(new Map()); // 재생 실패한 칸 → 다시 시도 안 함
  const [limit, setLimit] = useState(AUTO_LIMIT);
  const [slow, setSlow] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const sentinel = useRef<HTMLDivElement>(null);

  // 한 카드가 여러 묶음에 나올 일은 없지만(서버가 한 번만), 혹시 몰라 id로 한 번 더 거름
  const scenes: SceneItem[] = [];
  const seen = new Set<number>();
  for (const page of q.data?.pages ?? [])
    for (const s of page.scenes) if (!seen.has(s.cardId)) (seen.add(s.cardId), scenes.push(s));

  const canAuto = scenes.length < limit;

  // 바닥 근처(아래 400px 전)에 오면 다음 묶음
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !q.hasNextPage || !canAuto) return;
    const io = new IntersectionObserver(
      (entries) => entries[0]?.isIntersecting && !q.isFetchingNextPage && void q.fetchNextPage(),
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [q, canAuto]);

  // 첫 요청이 오래 걸리면 안내 문구
  useEffect(() => {
    if (!q.isPending) return;
    const t = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [q.isPending]);

  useEffect(() => () => window.clearTimeout(timer.current), []); // 화면을 떠나면 타이머 정리

  const later = (id: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPlaying(id), HOVER_MS);
  };
  const cancel = () => {
    window.clearTimeout(timer.current);
    setPlaying(null);
  };

  if (q.isError)
    return (
      <div className={styles.notice}>
        <p>장면을 불러오지 못했어요 · {q.error.message}</p>
        <button type="button" className={styles.more} onClick={() => void q.refetch()}>
          다시 시도
        </button>
      </div>
    );

  if (q.isSuccess && scenes.length === 0)
    return <p className={styles.notice}>{category ? "이 주제는 아직 공개된 장면이 없어요" : "아직 공개된 장면이 없어요"}</p>;

  return (
    <>
      {q.isPending && slow && <p className={styles.notice}>서버를 깨우는 중이에요 · 처음엔 30초쯤 걸릴 수 있어요</p>}
      <div className={styles.grid} onKeyDown={(e) => e.key === "Escape" && cancel()}>
        {q.isPending
          ? Array.from({ length: 12 }, (_, i) => <SceneTileSkeleton key={i} />)
          : scenes.map((s) => (
              <div
                key={s.cardId}
                className={styles.cell}
                onPointerEnter={(e) => e.pointerType === "mouse" && !failed.has(s.cardId) && later(s.cardId)}
                onPointerLeave={(e) => e.pointerType === "mouse" && cancel()}
                onFocus={() => !failed.has(s.cardId) && playing !== s.cardId && later(s.cardId)}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && cancel()} // 칸 밖으로 포커스가 나갈 때만
              >
                <SceneTile
                  scene={s}
                  playing={playing === s.cardId}
                  muted={muted}
                  failed={failed.get(s.cardId)}
                  action={action?.(s)}
                  linkState={linkState}
                  onPlay={() => {
                    window.clearTimeout(timer.current);
                    setPlaying(s.cardId);
                  }}
                  onStop={() => setPlaying((p) => (p === s.cardId ? null : p))}
                  onToggleMute={() => setMuted((m) => !m)}
                  onError={(m) => {
                    setFailed((f) => new Map(f).set(s.cardId, m));
                    setPlaying((p) => (p === s.cardId ? null : p));
                  }}
                />
              </div>
            ))}
        {q.isFetchingNextPage && Array.from({ length: 4 }, (_, i) => <SceneTileSkeleton key={`more-${i}`} />)}
      </div>

      <div ref={sentinel} aria-hidden="true" />
      {q.hasNextPage && !canAuto && !q.isFetchingNextPage && (
        <button type="button" className={styles.more} onClick={() => setLimit((n) => n + AUTO_LIMIT)}>
          장면 더 보기
        </button>
      )}
      {q.isSuccess && !q.hasNextPage && scenes.length > 12 && <p className={styles.end}>공개된 장면을 다 봤어요</p>}
    </>
  );
}
