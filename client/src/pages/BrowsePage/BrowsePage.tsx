// pages/BrowsePage/BrowsePage.tsx — /browse 공유 덱 둘러보기. 검색창에서 Enter → /browse?q=검색어 (검색 결과)
// 로그인 없이도 열림. 로그인했으면 이미 저장한 덱에 "저장함" 표시
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Loading } from "../../components/Loading";
import { useAuth } from "../../features/auth/useAuth";
import { PublicDeckTile } from "../../features/decks/components/PublicDeckTile/PublicDeckTile";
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
  const here = q ? `/browse?q=${encodeURIComponent(q)}` : "/browse"; // 덱 화면에서 돌아올 곳

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{q ? `‘${q}’ 검색 결과` : "공유 덱 둘러보기"}</h1>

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

      {decks.isPending && <Loading label={q ? "검색하는 중…" : "공유 덱을 불러오는 중…"} />}
      {decks.isError && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>덱을 불러오지 못했어요</p>
          <p>{decks.error.message}</p>
        </div>
      )}
      {decks.isSuccess && decks.data.length === 0 && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>{q ? `‘${q}’에 맞는 덱이 없어요` : "이 주제는 공개된 덱이 아직 없어요"}</p>
          <p>{q ? "철자를 확인하거나 다른 검색어로 다시 찾아보세요." : "다른 주제를 골라 보세요."}</p>
        </div>
      )}
      {decks.isSuccess && decks.data.length > 0 && (
        <section>
          <p className={styles.sub}>
            덱 {decks.data.length}개 · {sort === "popular" ? "많이 저장된 순" : "최근에 바뀐 순"}
          </p>
          <div className={styles.grid}>
            {decks.data.map((d) => (
              <PublicDeckTile key={d.deck.id} item={d} saved={saved.has(d.deck.id)} backTo={here} backLabel={q ? "검색 결과" : "둘러보기"} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
