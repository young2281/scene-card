// pages/ReviewPage/ReviewPage.tsx — /review 복습 화면 (영상 소리 듣기 → 모름 · 헷갈림 · 기억함 → 정답 공개)
// /review          → 오늘 복습 큐 (복습 날짜가 된 카드, 하루 한도까지)
// /review?deck=5   → 그 덱 카드 전부 (덱 순서대로)
// 평가는 누를 때마다 한 장씩 서버에 저장됨 → 중간에 그만둬도 누른 카드는 남음
// 여러 기능을 엮음: review(큐 · 평가) · cards(덱 카드 · 수정) · profile(별 · 통계)
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { Loading } from "../../components/Loading";
import { Modal } from "../../components/Modal";
import { ScenePlayer } from "../../components/ScenePlayer";
import { HighlightedText } from "../../components/HighlightedText";
import { CardEditor } from "../../features/cards/components/CardEditor/CardEditor";
import { useDeckCards } from "../../features/cards/hooks/useDeckCards";
import type { Card } from "../../features/cards/types";
import { useMyStats } from "../../features/profile/hooks/useMyStats";
import { RatingButtons, daysLater } from "../../features/review/components/RatingButtons/RatingButtons";
import { useGradeCard } from "../../features/review/hooks/useGradeCard";
import { useReviewQueue } from "../../features/review/hooks/useReviewQueue";
import type { Rating, ReviewCard } from "../../features/review/types";
import styles from "./ReviewPage.module.css";

// 학습하기 링크가 넘기는 "끝나면 돌아갈 곳" (12/6). 없으면 각 화면의 기본값
//   returnTo: 돌아갈 주소 (예: /my/decks/3) · returnState: 그 화면에 다시 넘길 state (그 화면의 뒤로 가기 정보 유지용)
export type StudyReturn = { returnTo?: string; returnState?: unknown };

// 복습 화면 한 장. 덱 카드는 nextDays(버튼 아래 "N일 뒤")가 없어서 선택
export type Item = Omit<ReviewCard, "nextDays"> & { nextDays?: ReviewCard["nextDays"] };

const PRAISE = ["완벽해요!", "귀가 트이고 있어요!", "이 표현, 이제 내 거예요"];

export function ReviewPage() {
  const [params] = useSearchParams();
  const deckId = Number(params.get("deck")) || null; // 없으면 오늘 복습
  return deckId ? <DeckReview key={deckId} deckId={deckId} /> : <TodayReview />;
}

// 오늘 복습: 서버가 골라 준 큐 그대로
// 12/21 결과 화면 버그 수정: 평가가 성공하면 복습 큐 캐시가 무효화돼서 다시 받아짐 (홈 "오늘 N장"을 맞추려고)
//   마지막 카드 뒤엔 다시 받은 큐가 빈 배열 → 예전엔 아래 "복습 완료" 화면이 세션(결과 화면 포함)을 통째로 덮었음
//   → 시작할 때 받은 목록을 started에 한 번만 담아 두고, 한 번 시작했으면 큐가 바뀌어도 그 목록으로 끝까지 감
function TodayReview() {
  const queue = useReviewQueue();
  const [started, setStarted] = useState<Item[] | null>(null);
  useEffect(() => {
    if (!started && queue.data?.length) setStarted(queue.data); // 처음 받은 카드 목록만 (빈 큐면 시작 안 함)
  }, [queue.data, started]);
  if (started) return <Session items={started} deckMode={false} backTo="/" />; // 시작했으면 큐 상태와 상관없이 유지
  if (queue.isPending) return <Loading label="오늘 복습할 카드를 불러오는 중…" />;
  if (queue.isError) return <Empty title="카드를 불러오지 못했어요" sub={queue.error.message} backTo="/" backLabel="홈으로" />;
  if (!queue.data.length)
    return <Empty title="복습 완료" sub="오늘 복습할 카드를 모두 마쳤어요. 유튜브에서 새 문장을 저장하면 여기서 복습할 수 있어요." backTo="/" backLabel="홈으로" />;
  return <Session items={queue.data} deckMode={false} backTo="/" />; // started가 담기기 전 첫 렌더 한 번
}

// 덱 학습: 덱 카드 전부를 덱 순서대로 (평가는 오늘 복습처럼 저장됨)
function DeckReview({ deckId }: { deckId: number }) {
  const deckCards = useDeckCards(deckId);
  const queue = useReviewQueue(); // 오늘 복습 큐 → 덱 카드 중 큐에 든 카드에 "오늘 복습" 표시
  const todayIds = new Set((queue.data ?? []).map((c) => c.id));
  const ret = (useLocation().state as StudyReturn | null) ?? {};
  const backTo = ret.returnTo ?? `/decks/${deckId}`; // 시작한 화면(내 덱 상세 · 공유 덱)으로, 없으면 저장소 덱 화면
  const backState = ret.returnState;
  if (deckCards.isPending) return <Loading label="덱 카드를 불러오는 중…" />;
  if (deckCards.isError) return <Empty title="카드를 불러오지 못했어요" sub={deckCards.error.message} backTo={backTo} backState={backState} backLabel="덱으로 돌아가기" />;
  const items: Item[] = deckCards.data;
  if (!items.length) return <Empty title="이 덱에는 아직 카드가 없어요" sub="저장소에서 카드를 넣으면 여기서 학습할 수 있어요." backTo={backTo} backState={backState} backLabel="덱으로 돌아가기" />;
  return <Session items={items} deckMode backTo={backTo} backState={backState} todayIds={todayIds} />;
}

// 카드가 없거나 못 불러왔을 때
function Empty({ title, sub, backTo, backState, backLabel }: { title: string; sub: string; backTo: string; backState?: unknown; backLabel: string }) {
  const navigate = useNavigate();
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <section className={`${styles.panel} ${styles.reward}`} role="status">
          <h1 className={styles.rewardTitle}>{title}</h1>
          <p className={styles.rewardSub}>{sub}</p>
          <div className={styles.rewardActions}>
            <button type="button" className={styles.primary} onClick={() => navigate(backTo, { state: backState })}>
              {backLabel}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

// preview: 공유 덱 미리 학습 (남의 카드라 평가를 저장 안 함 · 로그인 없이도 됨)
export type SessionProps = { items: Item[]; deckMode: boolean; backTo: string; backState?: unknown; preview?: boolean; backLabel?: string; todayIds?: Set<number> }; // todayIds: 오늘 복습 큐에 든 카드 (덱 학습에서 표시)

// 한 번의 복습. 시작할 때 받은 카드 목록을 그대로 씀 (도중에 큐가 다시 받아져도 순서가 안 흔들리게)
export function Session({ items: initial, deckMode, backTo, backState, preview = false, backLabel, todayIds }: SessionProps) {
  const navigate = useNavigate();
  const grade = useGradeCard();

  const [items, setItems] = useState(initial); // 수정한 카드는 여기서 바꿔 끼움
  const [idx, setIdx] = useState(0); // 지금 몇 번째 카드
  const [rating, setRating] = useState<Rating | null>(null); // 이 카드에 누른 평가 (null = 아직)
  const [days, setDays] = useState<number | null>(null); // 서버가 정한 다음 복습까지 며칠
  const [tally, setTally] = useState({ 1: 0, 2: 0, 3: 0, skipped: 0 }); // 모름 · 헷갈림 · 기억함 · 건너뜀 수
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [finished, setFinished] = useState(false);

  const total = items.length;
  const card = items[idx];

  const advance = () => {
    setMenuOpen(false);
    setRating(null);
    setDays(null);
    if (idx + 1 >= total) setFinished(true);
    else setIdx(idx + 1);
  };

  // 평가: 화면은 바로 정답을 보여 주고, 서버 저장은 뒤에서 함
  const answer = (r: Rating) => {
    setRating(r);
    setTally((t) => ({ ...t, [r]: t[r] + 1 }));
    if (preview) return; // 미리 학습: 서버에 안 보냄
    grade.mutate(
      { id: card.id, rating: r },
      {
        // 통계 · 카드 · 복습 큐 무효화는 useGradeCard의 meta로 옮김 (12/21, 정리는 lib/queryClient.ts 한 곳에서)
        onSuccess: (res) => setDays(res.intervalDays),
      },
    );
  };

  const skip = () => {
    setTally((t) => ({ ...t, skipped: t.skipped + 1 }));
    advance();
  };

  const nextDays = (r: Rating) => days ?? card.nextDays?.[r - 1]; // 서버 응답이 오기 전엔 미리 계산된 값

  // 키보드: 1 · 2 · 3 = 모름 · 헷갈림 · 기억함, Enter · Space · → = 다음 (입력 중이거나 창이 떠 있으면 무시)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished || editing || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!rating && (e.key === "1" || e.key === "2" || e.key === "3")) answer(Number(e.key) as Rating);
      else if (rating && (e.key === "Enter" || e.key === " " || e.key === "ArrowRight")) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (finished)
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <section className={`${styles.panel} ${styles.reward}`} role="status">
            <div className={styles.check}>
              <span className={styles.checkRing} />
              <span className={styles.checkDisc}>✓</span>
            </div>
            <h1 className={styles.rewardTitle}>{preview ? "미리 학습 끝!" : deckMode ? "이 덱 학습 끝!" : "오늘 복습 끝!"}</h1>
            <p className={styles.rewardSub}>
              기억함 {tally[3]} · 헷갈림 {tally[2]} · 모름 {tally[1]}
              {tally.skipped > 0 && ` · 건너뜀 ${tally.skipped}`}
            </p>
            {preview ? (
              <p className={styles.rewardSub}>미리 학습은 기록이 남지 않아요 · 덱을 저장하면 복습 날짜가 기록돼요</p>
            ) : (
              <Stars plus={tally[3]} />
            )}
            <div className={styles.rewardActions}>
              <button type="button" className={styles.primary} onClick={() => navigate(backTo, { state: backState })}>
                {backLabel ?? (deckMode ? "덱으로 돌아가기" : "복습 현황으로")}
              </button>
            </div>
          </section>
        </div>
      </div>
    );

  // 평가 후 아래 줄에 보여 줄 한 줄 피드백
  const feedback =
    rating === 1
      ? { icon: "↻", title: `괜찮아요, ${daysLater(nextDays(1)) || "곧"} 다시 보여드릴게요`, sub: "모르는 표현을 알아챈 것도 복습이에요" }
      : rating === 2
        ? { icon: "↻", title: `좋아요, ${daysLater(nextDays(2)) || "곧"} 한 번 더 들어봐요`, sub: "헷갈린 표현은 간격을 유지해서 다시 나와요" }
        : { icon: "✓", title: PRAISE[idx % PRAISE.length], sub: `이 장면은 ${daysLater(nextDays(3)) || "곧"} 다시 만나요 · 별 +1` };
  if (preview) feedback.sub = "미리 학습이라 기록은 저장되지 않아요"; // 남의 카드라 복습 날짜 없음

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        {/* 한 줄: 그만하기 · 진행도 · 카드 옵션 */}
        <div className={styles.topbar}>
          <button type="button" className={styles.close} onClick={() => navigate(backTo, { state: backState })} aria-label="그만하고 돌아가기" title="그만하기 · 평가한 카드는 저장돼 있어요">
            ✕
          </button>
          <div className={styles.track}>
            <div className={styles.bar} style={{ width: `${Math.round((idx / total) * 100)}%` }} />
          </div>
          <span className={styles.pos}>
            {idx + 1} / {total}
          </span>
          {todayIds?.has(card.id) && ( // 덱 학습 중인데 이 카드가 오늘 복습할 카드이기도 함
            <span className={styles.todayTag} title="오늘 복습할 카드예요 · 여기서 평가하면 오늘 복습에도 반영돼요">
              오늘 복습 카드
            </span>
          )}
          <div className={styles.menuWrap}>
            <button
              type="button"
              className={menuOpen ? `${styles.menuBtn} ${styles.menuBtnOn}` : styles.menuBtn}
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="카드 옵션"
              aria-expanded={menuOpen}
            >
              ⋯
            </button>
            {menuOpen && (
              <div className={styles.menu} role="menu">
                {!preview && ( // 남의 카드는 수정 못 함
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={() => {
                      setMenuOpen(false);
                      setEditing(true);
                    }}
                  >
                    카드 수정
                  </button>
                )}
                {!rating && (
                  <button type="button" role="menuitem" className={styles.menuItem} onClick={skip}>
                    이번엔 건너뛰기
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 영상 (화면 높이에 맞춰 줄어듦 → 아래 버튼까지 한 화면에) */}
        <div className={styles.stageVideo}>
          {/* key 없음: 카드가 바뀌어도 같은 플레이어에 새 구간만 cue (플레이어 재사용) */}
          <ScenePlayer
            videoId={card.videoId}
            start={card.startSeconds}
            end={card.endSeconds}
          />
        </div>

        {/* 평가 전: 떠올리기 안내 · 평가 후: 정답 공개 */}
        {!rating ? (
          <p className={styles.promptText}>
            소리를 먼저 듣고, 어떤 표현인지 떠올려 보세요
          </p>
        ) : (
          <section className={styles.answer}>
            <p className={styles.en}>
              <HighlightedText text={card.original} phrases={card.phrases} />{" "}
              {/* 12/7: 칠한 표현 형광펜 */}
            </p>
            <p className={styles.ko}>{card.translation}</p>
            {card.memo && <p className={styles.memo}>메모 · {card.memo}</p>}
          </section>
        )}
        {grade.isError && (
          <p className={styles.error}>
            평가를 저장하지 못했어요 · {grade.error.message}
          </p>
        )}

        {/* 아래 고정 줄: 평가 전엔 버튼 3개, 평가 후엔 피드백 + 다음 (같은 자리라 스크롤 안 해도 됨) */}
        <div className={styles.dock}>
          {!rating ? (
            <RatingButtons nextDays={card.nextDays} onRate={answer} />
          ) : (
            <div
              className={`${styles.feedback} ${rating === 3 ? styles.feedbackGood : ""}`}
              role="status"
            >
              <span className={styles.feedbackIcon} aria-hidden="true">
                {feedback.icon}
              </span>
              <span className={styles.feedbackText}>
                <strong>{feedback.title}</strong>
                <small>{feedback.sub}</small>
              </span>
              <button
                type="button"
                className={styles.next}
                onClick={advance}
                autoFocus
              >
                {idx + 1 >= total ? "결과 보기" : "다음"}{" "}
                <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
          <p className={styles.keys}>
            {!rating ? "키보드 1 · 2 · 3으로 평가" : "Enter · → 로 다음"}
          </p>
        </div>
      </div>

      {editing && (
        <Modal title="카드 수정" onClose={() => setEditing(false)}>
          <CardEditor
            card={card as Card}
            onDone={(updated) => {
              setItems((list) => list.map((c, i) => (i === idx ? { ...c, ...updated } : c))); // 바뀐 내용을 이 화면에도 반영
              setEditing(false);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

// 끝 화면의 별 (로그인한 복습에서만 그림 → 미리 학습은 통계를 요청하지 않음)
function Stars({ plus }: { plus: number }) {
  const { data: stats } = useMyStats(); // 평가할 때마다 새로 받아서 이미 반영됨
  return (
    <div className={styles.stars}>
      <span aria-hidden="true">★</span> 별 +{plus} · 총 {stats?.stars ?? 0}개
    </div>
  );
}
