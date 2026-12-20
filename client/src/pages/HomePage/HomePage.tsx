// pages/HomePage/HomePage.tsx — / 대시보드. 오늘 복습 · 연속 학습 · 인기 덱 · 내 덱 · (추천 주제 12/8 뺌) · 장면 둘러보기(12/6, 맨 아래 무한 스크롤)
// 로그인 없이도 열림: 그땐 위쪽이 서비스 소개로 바뀌고 "내 덱"은 숨김 (로그인 버튼은 Nav 오른쪽 위 하나만)
// 여러 기능을 모아 보여 줌: profile(통계) · cards(복습할 카드 수 · ✓) · decks(내 덱 · 공유 덱 · 담기 모달) · explore(장면)
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate } from "react-router";
import { Loading } from "../../components/Loading";
import { PlusIcon } from "../../components/Icons";
import { Toast } from "../../components/Toast";
import { LoginPrompt } from "../../features/auth/components/LoginPrompt/LoginPrompt";
import { useCopiedCardIds } from "../../features/cards/hooks/useCopiedCardIds";
import { cardKeys } from "../../features/cards/queryKeys";
import { CopyCardModal } from "../../features/decks/components/CopyCardModal";
import { HScroll } from "../../components/HScroll";
import { SceneGrid } from "../../features/explore/components/SceneGrid";
import type { SceneItem } from "../../features/explore/types";
import { isOnboarded } from "../../features/auth/onboarding";
import { SubNav } from "../../components/Layout";
import { Segmented } from "../../components/Segmented";
import { useAuth } from "../../features/auth/useAuth";
import { useCards } from "../../features/cards/hooks/useCards";
import type { Card } from "../../features/cards/types";
import { useDecks, usePublicDecks } from "../../features/decks/hooks/useDecks";
import { SearchBox } from "../../features/decks/components/SearchBox/SearchBox"; // 12/7 B안: 검색은 주제 칩 줄에서
import { DeckTileSkeleton, PublicDeckTile } from "../../features/decks/components/PublicDeckTile/PublicDeckTile";
import type { MyDeckItem } from "../../features/decks/types";
import { useMyStats } from "../../features/profile/hooks/useMyStats";
import { CATEGORIES, type Category, categoryLabel } from "../../lib/categories";
import { coverBackground } from "../../lib/cover";
import styles from "./HomePage.module.css";

// 12/8 주석: 추천 주제 섹션 뺌 (위 카테고리 칩 · 장면 둘러보기와 겹침)
// // 추천 주제 섹션의 제목 · 설명 (덱은 서버의 공개 덱에서 가져옴)
// const TOPICS: { category: Category; title: string; sub: string }[] = [
//   { category: "movie", title: "영화·드라마", sub: "영상 속 그 장면 그대로" },
//   { category: "business", title: "회의·비즈니스", sub: "일할 때 바로 쓰는 문장" },
//   { category: "daily", title: "일상·여행", sub: "카페부터 공항까지" },
// ];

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
  const [searchOpen, setSearchOpen] = useState(false); // 12/7: 칩 줄의 🔍를 눌러 검색창을 펼쳤는지

  // 장면 둘러보기: ＋ 담기 · ✓ (12/6)
  const qc = useQueryClient();
  const copiedIds = useCopiedCardIds(loggedIn); // 이미 내 카드에 담은 원본 카드 id (로그아웃이면 요청 안 함)
  const [copied, setCopied] = useState<Set<number>>(new Set()); // 방금 담은 카드 (내 카드 다시 받기 전 바로 ✓)
  const [copyFor, setCopyFor] = useState<SceneItem | null>(null); // 담기 모달
  const [askLogin, setAskLogin] = useState<string | null>(null); // 로그인 안내 모달
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000); // 알림은 4초 뒤 사라짐
    return () => window.clearTimeout(t);
  }, [toast]);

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
  // const streakDays = stats.data?.streakDays ?? 0; ← 12/8 주석: 안내 문장을 없애서 안 씀
  const week = stats.data?.week ?? [];
  // const todayDone = week[week.length - 1]?.done ?? false; ← 12/8 주석: 안내 문장을 없애서 안 씀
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
  const popular = all.filter((d) => category === "all" || d.deck.category === category).slice(0, 20); // 12/6: 4 → 20개 (서버가 최근 7일 저장 순 → 전체 저장 수 순으로 정렬해 줌)
  // const topics = TOPICS.map((t) => ({ ...t, decks: all.filter((d) => d.deck.category === t.category).slice(0, 4) })).filter(
  //   (t) => t.decks.length > 0 && (category === "all" || t.category === category),
  // ); ← 12/8 주석: 추천 주제 뺌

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
                {/* 12/8 주석: 안내 문장 없앰 (숫자 · 요일 동그라미로 충분)
                <span className={styles.streakSub}>
                  {heroLoading ? "불러오는 중…" : todayDone ? `오늘도 복습했어요 · ${streakDays}일째예요` : `오늘 복습하면 ${streakDays + 1}일째예요 · 오늘은 아직 안 했어요`}
                </span>
                */}
              </div>
              <ol className={styles.week} aria-label="최근 7일 복습 기록">
                {weekView.map((w) => (
                  <li key={w.date} className={styles.day}>
                    <span className={w.today ? `${styles.dayLabel} ${styles.dayToday}` : styles.dayLabel}>{w.label}</span>
                    <span
                      // className={w.done ? `${styles.dayDot} ${styles.dayDone}` : `${styles.dayDot} ${styles.dayOpen}`} ← 12/8 주석: 안 한 날을 지난날 · 오늘로 나눔
                      className={
                        w.done
                          ? `${styles.dayDot} ${styles.dayDone}`
                          : w.today
                            ? `${styles.dayDot} ${styles.dayOpen}` // 오늘 아직: 노란 점선 그대로 (할 일 신호)
                            : `${styles.dayDot} ${styles.dayMissed}` // 12/8: 지난날 안 함 → 회색 점선 + 회색 채움
                      }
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

      {/* 주제 필터: SubNav → Nav 바로 아래(머리 칸)에 그려져서 스크롤해도 같이 고정 (12/6) */}
      {/* 12/7 B안: 칩 줄 맨 앞에 🔍 → 누르면 그 자리에서 검색창 + ✕로 펼침 (칩은 오른쪽으로 밀림) */}
      <SubNav>
        <div className={searchOpen ? `${styles.filterBar} ${styles.filterBarOpen}` : styles.filterBar}>{/* 12/7: 폰에서 검색 펼치면 칩 숨김용 */}
          {searchOpen ? (
            <div className={styles.searchWrap}>
              <SearchBox autoFocus />
              <button type="button" className={styles.searchToggle} aria-label="검색 닫기" onClick={() => setSearchOpen(false)}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          ) : (
            <button type="button" className={styles.searchToggle} aria-label="검색 열기" onClick={() => setSearchOpen(true)}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-4-4" />
              </svg>
            </button>
          )}
          <Segmented
            options={[{ value: "all" as const, label: "전체" }, ...CATEGORIES]}
            value={category}
            onChange={setCategory}
            label="주제 필터"
            scroll // 12/7: 항상 한 줄 · 넘치면 옆으로 밀기
            className={styles.chipRow}
          /> {/* 내 저장소 덱 종류와 같은 공용 알약 토글 (12/6) */}
        </div>
      </SubNav>

      {/* 이번 주 인기 덱 */}
      <section className={styles.panel}>
        <div className={styles.sectionHead}>
          <div className={styles.sectionTitleRow}>
            <h2 className={styles.sectionTitle}>이번 주 인기 덱</h2>
            <span className={styles.sectionSub}>최근 7일 많이 저장된 순 · 저장 없이 바로 들어볼 수 있어요</span>
          </div>
        </div>
        {/* {publicDecks.isPending && <Loading variant="inline" label="인기 덱을 불러오는 중…" />} ← 12/7 주석: 글자 대신 빈 틀 */}
        {publicDecks.isPending && <DeckSkeletonRow label="이번 주 인기 덱 불러오는 중" />}
        {publicDecks.isError && <span className={styles.empty}>{publicDecks.error.message}</span>}
        {publicDecks.isSuccess && popular.length === 0 && (
          <span className={styles.empty}>{category === "all" ? "아직 공개된 덱이 없어요" : "이 주제는 공개된 덱이 아직 없어요"}</span>
        )}
        {/* 12/7: 덱 섹션 = 한 줄 가로 스크롤 (잘린 쪽 흐리게). 옛 <div className={styles.grid}> → HScroll */}
        {/* 12/16 CLS: 받은 뒤에만 그림 (이전: 받는 중에도 빈 줄이 빈 틀 아래 그려져 있다가, 빈 틀이 사라지면 위로 밀려 올라감 → 화면 밀림 0.19)
            이제 빈 틀이 있던 자리에 진짜 줄이 그대로 들어감 */}
        {publicDecks.isSuccess && popular.length > 0 && (
          <HScroll label="이번 주 인기 덱">
            {popular.map((d, i) => (
              // 12/16: 첫 화면에 보이는 앞 3개 표지를 먼저 받음
              <PublicDeckTile key={d.deck.id} item={d} backTo="/" backLabel="홈" priority={i < 3} />
            ))}
          </HScroll>
        )}
      </section>

      {/* 내 덱 (로그인했을 때만) */}
      {loggedIn && (
        <section className={styles.panel}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>내 덱</h2>
            <Link to="/library" className={styles.more}>내 저장소에서 모두 보기</Link>
          </div>
          {/* {myDecks.isPending && <Loading variant="inline" label="내 덱을 불러오는 중…" />} ← 12/7 주석: 글자 대신 빈 틀 */}
          {myDecks.isPending && <DeckSkeletonRow label="내 덱 불러오는 중" />}
          {myDecks.isError && <span className={styles.empty}>{myDecks.error.message}</span>}
          {myDecks.isSuccess && myTop.length === 0 && (
            <span className={styles.empty}>
              {category === "all"
                ? "아직 만든 덱이 없어요 · 내 저장소에서 새 덱을 만들어 보세요"
                : "이 주제의 내 덱이 없어요 · 내 저장소 → 덱 편집에서 주제를 골라 보세요"}
            </span>
          )}
          {/* 12/16 CLS: 인기 덱과 같은 이유로 받은 뒤에만 그림 */}
          {myDecks.isSuccess && myTop.length > 0 && (
            <HScroll label="내 덱">
              {myTop.map(({ item, due }) => (
                <MyDeckTile key={item.deck.id} item={item} due={due} />
              ))}
            </HScroll>
          )}
        </section>
      )}

      {/* 12/8 주석: 추천 주제 섹션 뺌 (카테고리 칩과 겹침)
      {topics.map((t) => (
        <section key={t.category} className={styles.panel}>
          <div className={styles.sectionHead}>
            <div className={styles.sectionTitleRow}>
              <span className={styles.kicker}>추천 주제</span>
              <h2 className={styles.sectionTitle}>{t.title}</h2>
              <span className={styles.sectionSub}>{t.sub}</span>
            </div>
          </div>
          <HScroll label={t.title}>
            {t.decks.map((d) => (
              <PublicDeckTile key={d.deck.id} item={d} backTo="/" backLabel="홈" />
            ))}
          </HScroll>
        </section>
      ))}
      */}

      {/* 장면 둘러보기 (12/6): 공개 카드를 최신 · 인기 쪽으로 기운 랜덤 순서로, 바닥까지 무한 스크롤 */}
      <section className={styles.panel}>
        <div className={styles.sectionHead}>
          <div className={styles.sectionTitleRow}>
            <h2 className={styles.sectionTitle}>장면 둘러보기</h2>
            <span className={styles.sectionSub}>마우스를 올리면 재생 · ＋로 한 장씩 담기</span>
          </div>
        </div>
        <SceneGrid
          category={category === "all" ? "" : category} // 위 주제 필터를 같이 씀
          viewer={session?.user.id ?? null}
          linkState={{ backTo: "/", backLabel: "홈" }}
          action={(s) =>
            copiedIds.has(s.cardId) || copied.has(s.cardId) ? (
              <span className={styles.sceneAdded} title="이미 내 카드에 있어요" aria-label="이미 내 카드에 있어요">
                ✓
              </span>
            ) : (
              <button
                type="button"
                className={styles.sceneAdd}
                onClick={() => (loggedIn ? setCopyFor(s) : setAskLogin("이 장면을 내 덱에 담으려면 로그인이 필요해요."))}
                aria-label={`내 덱에 담기 · ${s.original}`}
                title="이 장면 담기"
              >
                <PlusIcon size={16} />
              </button>
            )
          }
        />
      </section>

      {askLogin && <LoginPrompt message={askLogin} onClose={() => setAskLogin(null)} />}
      {copyFor && (
        <CopyCardModal
          publicDeckId={copyFor.deckId}
          card={{ id: copyFor.cardId, original: copyFor.original }}
          placeholder={copyFor.deckTitle}
          afterCopy={() => qc.invalidateQueries({ queryKey: cardKeys.all })} // 내 카드가 늘어남 → ✓도 여기서 계산됨
          onClose={() => setCopyFor(null)}
          onDone={({ copied: ok, message }) => {
            if (ok) setCopied((c) => new Set(c).add(copyFor.cardId));
            setToast(message);
          }}
        />
      )}
      {toast && <Toast text={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

// 내 덱 카드: 표지 아래에 복습할 카드 수
// 12/7: 표지 위 배지(카드 N · 복습할 카드) → 아래 글 줄로 (유튜브 썸네일을 가리면 안 돼서)
function MyDeckTile({ item, due }: { item: MyDeckItem; due: number }) {
  const { deck } = item;
  return (
    <Link to={`/my/decks/${deck.id}`} className={styles.tile} aria-label={`${deck.title} 덱 열기`}> {/* 12/6: 내 덱 상세(공유 덱과 같은 화면)로 */}
      <div className={styles.cover} style={{ background: coverBackground(deck.coverUrl, item.coverVideoId) }} />
      {/* 12/7 주석: 표지 위 배지
      <span className={styles.coverBadge}>카드 {deck.cardCount}</span>
      <span className={due ? `${styles.dueChip} ${styles.dueOn}` : styles.dueChip}>…</span> */}
      <div className={styles.tileText}>
        {/* 12/7: 주제 칩 (항상 · 주제를 안 고른 덱은 안 보임) */}
        {/* {categoryLabel(deck.category) && <span className={styles.category}>{categoryLabel(deck.category)}</span>}
        <span className={`${styles.tileTitle} ${styles.ellipsis}`}>{deck.title}</span> ← 12/8 주석: 주제 칩을 제목 오른쪽으로 */}
        <span className={styles.titleRow}>
          <span className={`${styles.tileTitle} ${styles.ellipsis}`}>{deck.title}</span>
          {categoryLabel(deck.category) && <span className={styles.category}>{categoryLabel(deck.category)}</span>}
        </span>
        <span className={styles.tileMeta}>
          {deck.isSaved ? "저장한 덱" : "내가 만든 덱"} · 카드 {deck.cardCount} ·{" "}
          <span className={due ? `${styles.dueText} ${styles.dueOn}` : styles.dueText}>
            {due ? `복습할 카드 ${due}장` : deck.cardCount > 0 ? "복습 완료" : "카드 없음"}
          </span>
        </span>
      </div>
    </Link>
  );
}

// 12/7: 덱 섹션을 불러오는 동안 — 덱 칸 빈 틀 4개를 같은 한 줄(HScroll)에 깔아 둠 → 다 받으면 그 자리에 진짜 덱
function DeckSkeletonRow({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <HScroll>
        {Array.from({ length: 4 }, (_, i) => (
          <DeckTileSkeleton key={i} />
        ))}
      </HScroll>
    </div>
  );
}
