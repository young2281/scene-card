// pages/MyDeckPage/MyDeckPage.tsx — /my/decks/:deckId 내 덱 상세 (12/6)
// 홈의 "내 덱"이나 내가 만든 공개 덱을 열면 여기로 → 공유 덱 화면과 같은 모양(DeckDetailView)
// 버튼: 학습하기(/review?deck=) · 내 저장소에서 열기(/decks/:id, 편집은 거기서). 카드는 ▶ 재생만
// 데이터: 이미 있는 hook만 조립 (서버 API 추가 없음, 저장소 · 홈과 같은 캐시라 요청도 안 늘어남)
//   decks(내 덱 · 카드 순서) · cards(카드 내용) · profile(만든 사람 = 나)
import { useMemo } from "react";
import { Link, useLocation, useParams } from "react-router";
import { Avatar } from "../../components/Avatar";
import { BackLink } from "../../components/BackLink";
import { Loading } from "../../components/Loading";
import { useCards } from "../../features/cards/hooks/useCards";
import { useDecks } from "../../features/decks/hooks/useDecks";
import { useMe } from "../../features/profile/hooks/useMe";
import { DeckDetailView, detailButton, type DetailCard } from "../components/DeckDetailView/DeckDetailView";
import detailStyles from "../components/DeckDetailView/DeckDetailView.module.css";
import type { StudyReturn } from "../ReviewPage/ReviewPage";

export function MyDeckPage() {
  const { deckId = "" } = useParams();
  const from = (useLocation().state as { backTo?: string; backLabel?: string } | null) ?? {};
  const back = { to: from.backTo ?? "/", label: from.backLabel ?? "홈" };
  const decks = useDecks();
  const cards = useCards();
  const me = useMe();

  const item = decks.data?.find((d) => d.deck.id === Number(deckId)); // 내 덱 중 이 덱
  // 덱 안 순서(cardIds)대로 카드 내용을 붙임. 카드 목록을 id로 한 번 찾아 두고 순서대로 꺼냄
  const deckCards = useMemo<DetailCard[]>(() => {
    if (!item || !cards.data) return [];
    const byId = new Map(cards.data.map((c) => [c.id, c]));
    return item.cardIds.flatMap((id) => {
      const c = byId.get(id);
      return c ? [c] : []; // 방금 지운 카드처럼 목록에 없으면 건너뜀
    });
  }, [item, cards.data]);

  if (decks.isPending || cards.isPending) return <Loading label="덱을 불러오는 중…" />;
  if (!item)
    return (
      <div className={detailStyles.page}>
        <BackLink to={back.to} label={back.label} />
        <p className={detailStyles.empty}>
          덱을 찾을 수 없어요 · 삭제됐거나 내 덱이 아니에요. <Link to="/library">내 저장소로</Link>
        </p>
      </div>
    );

  const { deck } = item;
  return (
    <DeckDetailView
      back={back}
      title={deck.title}
      description={deck.description}
      coverUrl={deck.coverUrl}
      byline={
        deck.isSaved ? (
          // 저장한 복사본: 만든 사람은 원본 쪽 정보라 여기선 "저장한 덱" + 원본 링크
          <>
            <span className={detailStyles.author}>저장한 덱</span>
            <span>
              · 카드 {deck.cardCount}장
              {deck.sourceDeckId !== null && (
                <>
                  {" · "}
                  <Link to={`/browse/${deck.sourceDeckId}`}>원본 보기</Link>
                </>
              )}
            </span>
          </>
        ) : (
          <>
            <span className={detailStyles.author}>
              <Avatar name={me.data?.name ?? ""} src={me.data?.avatar} size={22} />
              {me.data?.name ?? "나"}
            </span>
            <span>
              · 카드 {deck.cardCount}장 · {deck.isPublic ? "공개 중" : "나만 보기"}
            </span>
          </>
        )
      }
      actions={
        <>
          {/* 학습이 끝나면 이 화면으로 (뒤로 가기 정보도 같이 넘겨 유지) */}
          <Link to={`/review?deck=${deck.id}`} state={{ returnTo: `/my/decks/${deck.id}`, returnState: from } satisfies StudyReturn} className={detailButton.primary}>
            <span aria-hidden="true">▶</span> 학습하기
          </Link>
          <Link to={`/decks/${deck.id}`} className={detailButton.outline}>
            내 저장소에서 열기
          </Link>
        </>
      }
      cards={deckCards} // 카드 오른쪽 버튼 없음 (▶ 재생은 썸네일 위). 편집은 "내 저장소에서 열기"
    />
  );
}
