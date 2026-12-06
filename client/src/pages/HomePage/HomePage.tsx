// pages/HomePage/HomePage.tsx — / 대시보드. 오늘 복습 · 연속 학습 · 인기 덱 · 내 덱 · 추천 주제
// 로그인 없이도 열림: 그땐 위쪽이 서비스 소개로 바뀌고 "내 덱"은 숨김 (로그인 버튼은 Nav 오른쪽 위 하나만)
// 여러 기능을 모아 보여 줌: profile(통계) · cards(복습할 카드 수) · decks(내 덱 · 공유 덱)
import { useMemo, useState } from "react";
import { Link, Navigate } from "react-router";
import { Loading } from "../../components/Loading";
import { isOnboarded } from "../../features/auth/onboarding";
import { useAuth } from "../../features/auth/useAuth";
import { useCards } from "../../features/cards/hooks/useCards";
import type { Card } from "../../features/cards/types";
import { useDecks, usePublicDecks } from "../../features/decks/hooks/useDecks";
import { PublicDeckTile } from "../../features/decks/components/PublicDeckTile/PublicDeckTile";
import type { MyDeckItem } from "../../features/decks/types";
import { useMyStats } from "../../features/profile/hooks/useMyStats";
import { CATEGORIES, type Category } from "../../lib/categories";
import { coverBackground } from "../../lib/cover";
import styles from "./HomePage.module.css";

// 추천 주제 섹션의 제목 · 설명 (덱은 서버의 공개 덱에서 가져옴)
const TOPICS: { category: Category; title: string; sub: string }[] = [
  { category: "movie", title: "영화·드라마", sub: "영상 속 그 장면 그대로" },
  { category: "business", title: "회의·비즈니스", sub: "일할 때 바로 쓰는 문장" },
  { category: "daily", title: "일상·여행", sub: "카페부터 공항까지" },
];

// 복습 날짜가 없거나(새 카드) 지났으면 복습할 카드 (서버 기준과 같음)
const isDue = (c: Card, now: number) => !c.nextReviewAt || new Date(c.nextReviewAt).getTime() <= now;

export function HomePage() {
  const { session, loading } = useAuth();
  const loggedIn = !!session;
  const stats = useMyStats(loggedIn); // 로그아웃이면 요청 안 보냄 (401 안 남)
  const cards = useCards(loggedIn);
  const myDecks = useDecks(loggedIn);
  const publicDecks = usePublicDecks(); // 저장 많은 순으로 한 번 받아 와서 주제 필터는 화면에서 거름
  const [category, setCategory] = useState<Category | "all">("all");

  // 복습할 카드 id 모음 (덱마다 "복습할 카드 N장" 셀 때 씀)
  const dueIds = useMemo(() => {
    const now = Date.now();
    return new Set((cards.data ?? []).filter((c) => isDue(c, now)).map((c) => c.id));
  }, [cards.data]);

  // 히어로(오늘 복습 · 칩 · 연속 학습)가 같이 보는 로딩 하나: 둘 중 하나라도 받는 중이면 숫자 대신 "–"
  // (0으로 보고 "복습 완료" · "0일 연속"이 잠깐 뜨지 않게)
  const heroLoading = stats.isPending || cards.isPending;
  const show = (n: number | undefined) => (heroLoading || n === undefined ? "–" : n); // 받기 전엔 "–"
  const todayDue = stats.data?.todayRemaining ?? 0; // 오늘 할 몫 (하루 한도까지)
  const today = new Date().toDateString();
  const addedToday = (cards.data ?? []).filter((c) => new Date(c.createdAt).toDateString() === today).length; // 오늘 저장한 카드
  const streakDays = stats.data?.streakDays ?? 0;
  const week = stats.data?.week ?? [];
  const todayDone = week[week.length - 1]?.done ?? false;
  // 받기 전엔 week가 []라 동그라미 줄이 사라졌다 생김 → 빈 동그라미 7개로 자리를 잡아 둠 (아래 내용이 안 밀리게)
  const weekView = heroLoading
    ? Array.from({ length: 7 }, (_, i) => ({ date: `loading-${i}`, label: "", done: false, today: false }))
    : week;

  // 내 덱: 복습할 카드가 많은 덱부터 4개
  const myTop = useMemo(
    () =>
      (myDecks.data ?? [])
        .filter((item) => category === "all" || item.deck.category === category) // 위 주제 필터를 내 덱에도
        .map((item) => ({ item, due: item.cardIds.filter((id) => dueIds.has(id)).length }))
        .sort((a, b) => b.due - a.due)
        .slice(0, 4),
    [myDecks.data, dueIds, category],
  );

  const all = publicDecks.data ?? [];
  const popular = all.filter((d) => category === "all" || d.deck.category === category).slice(0, 4);
  const topics = TOPICS.map((t) => ({ ...t, decks: all.filter((d) => d.deck.category === t.category).slice(0, 4) })).filter(
    (t) => t.decks.length > 0 && (category === "all" || t.category === category),
  );

  if (loading) return <Loading />; // 로그인 확인 전 (로그아웃 화면이 잠깐 보였다 바뀌지 않게)
  if (session && !isOnboarded(session)) return <Navigate to="/welcome" replace />; // 홈은 RequireAuth 밖이라 여기서 확인

  return (
    <div className={styles.page}>
      {/* 오늘 복습 + 연속 학습 (로그아웃이면 로그인 안내) */}
      {loggedIn ? (
        <>
          <section className={styles.hero}>
            <div className={styles.todayBlock}>
              <h1 className={styles.todayTitle}>
                <Link to="/review" className={styles.todayLink}>
                  <span className={styles.playCircle} aria-hidden="true">{heroLoading ? "·" : todayDue > 0 ? "▶" : "✓"}</span>
                  {heroLoading ? (
                    <span>불러오는 중…</span>
                  ) : todayDue > 0 ? (
                    <span>
                      오늘 카드 <span className={styles.todayCount}>{todayDue}</span>장 복습 시작
                    </span>
                  ) : (
                    <span>복습 완료</span>
                  )}
                </Link>
              </h1>

              <div className={styles.chips}>
                <span className={`${styles.chip} ${styles.chipSoft} ${styles.chipDone}`} title="오늘 평가한 카드 수">
                  오늘 복습 완료 <span className={styles.chipNum}>{show(stats.data?.todayReviewed)}</span>장
                </span>
                <span className={`${styles.chip} ${styles.chipSoft} ${styles.chipAdded}`} title="오늘 확장에서 저장한 카드 수">
                  오늘 추가 <span className={styles.chipNum}>{show(addedToday)}</span>장
                </span>
              </div>
            </div>

            <div className={styles.streak}>
              <div className={styles.streakText}>
                <span className={styles.streakTitle}>
                  <span className={styles.streakNum}>{show(stats.data?.streakDays)}</span>일 연속 학습 중
                </span>
                <span className={styles.streakSub}>
                  {heroLoading ? "불러오는 중…" : todayDone ? `오늘도 복습했어요 · ${streakDays}일째예요` : `오늘 복습하면 ${streakDays + 1}일째예요 · 오늘은 아직 안 했어요`}
                </span>
              </div>
              <ol className={styles.week} aria-label="최근 7일 복습 기록">
                {weekView.map((w) => (
                  <li key={w.date} className={styles.day}>
                    <span className={w.today ? `${styles.dayLabel} ${styles.dayToday}` : styles.dayLabel}>{w.label}</span>
                    <span
                      className={w.done ? `${styles.dayDot} ${styles.dayDone}` : `${styles.dayDot} ${styles.dayOpen}`}
                      aria-label={`${w.label} · ${w.done ? "복습함" : "안 함"}`}
                    >
                      {w.done ? "✓" : ""}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </>
      ) : (
        <section className={styles.hero}>
          <div className={styles.todayBlock}>
            <h1 className={styles.todayTitle}>유튜브에서 저장한 문장을 장면째 복습해요</h1>
            <p className={styles.guestSub}>확장에서 문장을 저장하면, 여기서 그 장면 소리를 들으며 복습할 수 있어요. 오른쪽 위에서 로그인해 주세요.</p>
          </div>
        </section>
      )}

      {/* 주제 필터 */}
      <div role="group" aria-label="주제 필터" className={styles.filters}>
        {[{ value: "all" as const, label: "전체" }, ...CATEGORIES].map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={category === c.value}
            className={category === c.value ? `${styles.filter} ${styles.filterOn}` : styles.filter}
            onClick={() => setCategory(c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* 이번 주 인기 카드 */}
      <section className={styles.panel}>
        <div className={styles.sectionHead}>
          <div className={styles.sectionTitleRow}>
            <h2 className={styles.sectionTitle}>이번 주 인기 카드</h2>
            <span className={styles.sectionSub}>많이 저장된 순 · 저장 없이 바로 들어볼 수 있어요</span>
          </div>
        </div>
        {publicDecks.isPending && <Loading variant="inline" label="인기 덱을 불러오는 중…" />}
        {publicDecks.isError && <span className={styles.empty}>{publicDecks.error.message}</span>}
        {publicDecks.isSuccess && popular.length === 0 && (
          <span className={styles.empty}>{category === "all" ? "아직 공개된 덱이 없어요" : "이 주제는 공개된 덱이 아직 없어요"}</span>
        )}
        <div className={styles.grid}>
          {popular.map((d) => (
            <PublicDeckTile key={d.deck.id} item={d} backTo="/" backLabel="홈" />
          ))}
        </div>
      </section>

      {/* 내 덱 (로그인했을 때만) */}
      {loggedIn && (
        <section className={styles.panel}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>내 덱</h2>
            <Link to="/library" className={styles.more}>내 저장소에서 모두 보기</Link>
          </div>
          {myDecks.isPending && <Loading variant="inline" label="내 덱을 불러오는 중…" />}
          {myDecks.isError && <span className={styles.empty}>{myDecks.error.message}</span>}
          {myDecks.isSuccess && myTop.length === 0 && (
            <span className={styles.empty}>
              {category === "all"
                ? "아직 만든 덱이 없어요 · 내 저장소에서 새 덱을 만들어 보세요"
                : "이 주제의 내 덱이 없어요 · 내 저장소 → 덱 편집에서 주제를 골라 보세요"}
            </span>
          )}
          <div className={styles.grid}>
            {myTop.map(({ item, due }) => (
              <MyDeckTile key={item.deck.id} item={item} due={due} />
            ))}
          </div>
        </section>
      )}

      {/* 추천 주제 */}
      {topics.map((t) => (
        <section key={t.category} className={styles.panel}>
          <div className={styles.sectionHead}>
            <div className={styles.sectionTitleRow}>
              <span className={styles.kicker}>추천 주제</span>
              <h2 className={styles.sectionTitle}>{t.title}</h2>
              <span className={styles.sectionSub}>{t.sub}</span>
            </div>
          </div>
          <div className={styles.grid}>
            {t.decks.map((d) => (
              <PublicDeckTile key={d.deck.id} item={d} backTo="/" backLabel="홈" />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// 내 덱 카드: 표지에 복습할 카드 수
function MyDeckTile({ item, due }: { item: MyDeckItem; due: number }) {
  const { deck } = item;
  return (
    <Link to={`/decks/${deck.id}`} className={styles.tile} aria-label={`${deck.title} 덱 열기`}>
      <div className={styles.cover} style={{ background: coverBackground(deck.coverUrl, item.coverVideoId) }}>
        <span className={styles.coverBadge}>카드 {deck.cardCount}</span>
        <span className={due ? `${styles.dueChip} ${styles.dueOn}` : styles.dueChip}>
          {due ? `복습할 카드 ${due}장` : deck.cardCount > 0 ? "복습 완료" : "카드 없음"}
        </span>
      </div>
      <div className={styles.tileText}>
        <span className={`${styles.tileTitle} ${styles.ellipsis}`}>{deck.title}</span>
        <span className={styles.tileMeta}>{deck.isSaved ? "저장한 덱" : "내가 만든 덱"}</span>
      </div>
    </Link>
  );
}
