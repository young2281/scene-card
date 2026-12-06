// pages/SharedDeckPage/SharedDeckPage.tsx — /browse/:deckId 공유 덱 하나 (로그인 없이도 열림)
// 카드는 ▶로 저장 없이 들어볼 수 있음. 저장하면 내 저장소에 복사본이 생기고 거기서 학습 · 편집
// 버튼: 이미 저장 → 학습하기 · 저장소에서 열기 / 아니면 → 저장 (로그아웃이면 로그인 안내)
// 12/6: 화면은 pages/components/DeckDetailView(내 덱 상세와 공용), 내가 만든 덱이면 /my/decks/:id로 넘김
// 여러 기능을 엮음: auth(로그인 여부 · 안내 모달) · decks(공유 덱 · 저장) · cards(저장 후 내 카드 새로 받기)
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { PlusIcon } from "../../components/Icons";
import { Loading } from "../../components/Loading";
import { Toast } from "../../components/Toast";
import { LoginPrompt } from "../../features/auth/components/LoginPrompt/LoginPrompt";
import { useAuth } from "../../features/auth/useAuth";
import { cardKeys } from "../../features/cards/queryKeys";
import { useCopiedCardIds } from "../../features/cards/hooks/useCopiedCardIds";
import { useSaveDeck } from "../../features/decks/hooks/useDeckMutations";
import { CopyCardModal } from "../../features/decks/components/CopyCardModal";
import { useDecks, usePublicDeck } from "../../features/decks/hooks/useDecks";
import type { PublicCard, PublicDeckDetail } from "../../features/decks/types";
import { ApiError } from "../../lib/apiClient";
import { track } from "../../lib/busy";
import styles from "./SharedDeckPage.module.css";
import { Avatar } from "../../components/Avatar";
import { BackLink } from "../../components/BackLink";
import { DeckDetailView, detailButton } from "../components/DeckDetailView/DeckDetailView";
import detailStyles from "../components/DeckDetailView/DeckDetailView.module.css";
import type { StudyReturn } from "../ReviewPage/ReviewPage"; // 덱을 못 찾았을 때도 같은 여백

export function SharedDeckPage() {
  const { deckId = "" } = useParams();
  const q = usePublicDeck(deckId);
  if (q.isPending) return <Loading label="덱을 불러오는 중…" />;
  if (q.isError)
    return (
      <div className={detailStyles.page}>
        <BackLink to="/" label="홈" />
        <p className={detailStyles.empty}>
          {q.error instanceof ApiError && q.error.status === 404 ? "덱을 찾을 수 없어요 · 비공개로 바뀌었거나 삭제된 덱이에요" : q.error.message}
        </p>
      </div>
    );
  return <SharedDeckView detail={q.data} />;
}

function SharedDeckView({ detail }: { detail: PublicDeckDetail }) {
  const { deck, owner, saves, cards } = detail;
  const from = (useLocation().state as { backTo?: string; backLabel?: string } | null) ?? {};
  const { session } = useAuth();
  const qc = useQueryClient();
  const myDecks = useDecks(!!session); // 로그아웃이면 요청 안 함
  const save = useSaveDeck();

  const isMine = session?.user.id === deck.ownerId; // 내가 공유한 덱
  const myCopy = myDecks.data?.find((d) => d.deck.sourceDeckId === deck.id)?.deck; // 이미 저장한 내 복사본

  const [askLogin, setAskLogin] = useState<string | null>(null); // 로그인 안내 모달 문구 (null = 닫힘)
  const [copyFor, setCopyFor] = useState<PublicCard | null>(null); // 카드 담기 모달 (어느 덱에 넣을지)
  const [copied, setCopied] = useState<Set<number>>(new Set()); // 이 화면에서 방금 담은 카드 id (내 카드 다시 받기 전 잠깐 바로 ✓)
  const copiedIds = useCopiedCardIds(!!session); // 12/6: 이미 내 카드에 담은 원본 카드 id 모음 → 다시 들어와도 ✓ 유지 (로그아웃이면 요청 안 함)
  const [toast, setToast] = useState<string | null>(null);
  // 알림은 4초 뒤 사라짐
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  function onSave() {
    if (!session) return setAskLogin("이 덱을 내 저장소에 저장하려면 로그인이 필요해요."); // 요청 보내기 전에 확인 → 401 안 남
    // track: 저장 + 내 카드 다시 받기가 끝날 때까지 가운데 로딩
    void track(async () => {
      try {
        await save.mutateAsync(deck.id);
        await qc.invalidateQueries({ queryKey: cardKeys.all }); // 카드가 복사돼서 내 카드도 새로 받음
        setToast("내 저장소에 저장했어요 · 이제 학습하고 편집할 수 있어요");
      } catch (e) {
        setToast(e instanceof Error ? e.message : "저장하지 못했어요");
      }
    });
  }

  // 내가 만든 덱(공개한 원본)은 내 덱 상세로 (같은 화면 + 학습하기 · 내 저장소에서 열기). replace → 뒤로 가기에 안 쌓임
  if (isMine) return <Navigate to={`/my/decks/${deck.id}`} replace />;

  // 학습하기가 왼쪽 — 저장한 덱이면 기록되는 학습, 아니면 미리 학습(기록 안 됨)
  const actions = (
    <>
      <Link
        to={myCopy ? `/review?deck=${myCopy.id}` : `/browse/${deck.id}/study`}
        state={{ returnTo: `/browse/${deck.id}`, returnState: from } satisfies StudyReturn} // 학습이 끝나면 이 덱으로, 이 덱의 뒤로 가기(검색 결과 등)도 유지 (12/6)
        className={detailButton.primary}
      >
        <span aria-hidden="true">▶</span> 학습하기
      </Link>
      {myCopy ? (
        <Link to={`/decks/${myCopy.id}`} className={detailButton.outline}>
          내 저장소에서 열기
        </Link>
      ) : (
        <button type="button" className={detailButton.outline} onClick={onSave} disabled={save.isPending} aria-haspopup={session ? undefined : "dialog"}>
          {save.isPending ? "저장하는 중…" : <><PlusIcon size={14} /> 내 저장소에 저장</>}
        </button>
      )}
    </>
  );

  return (
    <DeckDetailView
      back={{ to: from.backTo ?? "/", label: from.backLabel ?? "홈" }} // 돌아갈 곳을 안 넘기고 들어오면(공유 링크 · 새로고침) 홈으로 (12/6)
      title={deck.title}
      description={deck.description}
      coverUrl={deck.coverUrl}
      byline={
        <>
          <span className={detailStyles.author}>
            <Avatar name={owner?.name ?? ""} src={owner?.avatar} size={22} /> {/* 만든 사람 사진 */}
            {owner?.name ?? "알 수 없음"}
          </span>
          <span>
            · 카드 {deck.cardCount}장 · 저장 {saves.toLocaleString("en-US")} {/* 몇 명이 저장했는지 (0이어도 보임) */}
          </span>
        </>
      }
      actions={actions}
      cards={cards}
      cardAction={(card) =>
        myCopy || copiedIds.has(card.id) || copied.has(card.id) ? ( // 덱 통째 저장 · 내 카드에 복사본 있음 · 방금 담음
          <span className={styles.added} title="이미 내 카드에 있어요" aria-label="이미 내 카드에 있어요">
            ✓
          </span>
        ) : (
          <button
            type="button"
            className={styles.add}
            onClick={() => (session ? setCopyFor(card) : setAskLogin("이 카드를 내 덱에 담으려면 로그인이 필요해요."))}
            aria-label={`내 덱에 담기 · ${card.original}`}
            title="이 카드만 내 덱에 담기"
          >
            <PlusIcon size={18} />
          </button>
        )
      }
    >
      {askLogin && <LoginPrompt message={askLogin} onClose={() => setAskLogin(null)} />}
      {/* 담기 모달 (12/6: features/decks/components/CopyCardModal로 꺼냄, 홈 장면 둘러보기도 같이 씀) */}
      {copyFor && (
        <CopyCardModal
          publicDeckId={deck.id}
          card={copyFor}
          placeholder={deck.title} // 공유 덱 이름을 예시로
          afterCopy={() => qc.invalidateQueries({ queryKey: cardKeys.all })} // 내 카드가 하나 늘어남
          onClose={() => setCopyFor(null)}
          onDone={({ copied: ok, message }) => {
            if (ok) setCopied((s) => new Set(s).add(copyFor.id)); // 방금 담음 · 이미 있음 → ✓
            setToast(message);
          }}
        />
      )}
      {toast && <Toast text={toast} onClose={() => setToast(null)} />}
    </DeckDetailView>
  );
}
