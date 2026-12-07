// pages/BrowsePage/BrowsePage.tsx — /browse?q=검색어 공유 덱 검색 결과. 검색창에서 Enter로 옴
// 12/6: 둘러보기 화면은 없앰 (홈이 둘러보기) → 검색어 없이 /browse로 오면 홈으로
// 로그인 없이도 열림. 로그인했으면 이미 저장한 덱에 "저장함" 표시
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { BackLink } from "../../components/BackLink"; // 12/8: 덱 화면과 같은 ‹ 버튼
import { Loading } from "../../components/Loading";
import { useAuth } from "../../features/auth/useAuth";
import { PublicDeckTile } from "../../features/decks/components/PublicDeckTile/PublicDeckTile";
import { SearchBox } from "../../features/decks/components/SearchBox/SearchBox"; // 12/7 B안: Nav 대신 여기서 검색어 바꿈
import { usePublicDecks } from "../../features/decks/hooks/useDecks";
import { useSavedDeckIds } from "../../features/decks/hooks/useSavedDeckIds";
import { CATEGORIES, type Category } from "../../lib/categories";
import styles from "./BrowsePage.module.css";

type Sort = "popular" | "recent";

export function BrowsePage() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const { session } = useAuth();
  const [category, setCategory] = useState<Category | "all">("all");
  const [sort, setSort] = useState<Sort>("popular");
  const decks = usePublicDecks({ q: q || undefined, category: category === "all" ? undefined : category, sort });
  const saved = useSavedDeckIds(!!session); // 로그아웃이면 요청 안 함
  const here = `/browse?q=${encodeURIComponent(q)}`; // 덱 화면에서 돌아올 곳

  if (!q) return <Navigate to="/" replace />; // 검색어가 없으면 볼 게 없음 → 홈 (replace: 뒤로 가기에 안 쌓임)

  return (
    <div className={styles.page}>
      {/* 12/8: 검색은 홈 칩 줄에서만 열리니까 늘 홈으로 (navigate(-1)이 아니라서 링크로 바로 들어와도 사이트 밖으로 안 나감) */}
      <BackLink to="/" label="홈" />
      <h1 className={styles.title}>‘{q}’ 검색 결과</h1>

      {/* 12/7 B안: 검색창 (지금 검색어가 채워진 채로 · 결과 화면이라 강조) */}
      <div className={styles.searchRow}>
        <SearchBox key={q} initial={q} active />
      </div>

      {/* 주제 필터 + 정렬 */}
      <div className={styles.controls}>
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
        <div role="group" aria-label="정렬" className={styles.filters}>
          {(["popular", "recent"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={sort === v}
              className={sort === v ? `${styles.filter} ${styles.filterOn}` : styles.filter}
              onClick={() => setSort(v)}
            >
              {v === "popular" ? "인기순" : "최신순"}
            </button>
          ))}
        </div>
      </div>

      {decks.isPending && <Loading label="검색하는 중…" />}
      {decks.isError && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>덱을 불러오지 못했어요</p>
          <p>{decks.error.message}</p>
        </div>
      )}
      {decks.isSuccess && decks.data.length === 0 && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>‘{q}’에 맞는 덱이 없어요</p>
          <p>철자를 확인하거나 다른 검색어 · 주제로 다시 찾아보세요.</p>
        </div>
      )}
      {decks.isSuccess && decks.data.length > 0 && (
        <section>
          <p className={styles.sub}>
            덱 {decks.data.length}개 · {sort === "popular" ? "많이 저장된 순" : "최근에 바뀐 순"}
          </p>
          <div className={styles.grid}>
            {decks.data.map((d) => (
              <PublicDeckTile key={d.deck.id} item={d} saved={saved.has(d.deck.id)} backTo={here} backLabel="검색 결과" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
