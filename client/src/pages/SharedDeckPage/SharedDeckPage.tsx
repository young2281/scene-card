// pages/SharedDeckPage/SharedDeckPage.tsx — /browse/:deckId 공유 덱 하나 (로그인 없이도 열림)
// 카드는 ▶로 저장 없이 들어볼 수 있음. 저장하면 내 저장소에 복사본이 생기고 거기서 학습 · 편집
// 버튼: 내가 만든 덱 → 내 저장소에서 열기 / 이미 저장 → 학습하기 · 저장소에서 열기 / 아니면 → 저장 (로그아웃이면 로그인 안내)
// 여러 기능을 엮음: auth(로그인 여부 · 안내 모달) · decks(공유 덱 · 저장) · cards(저장 후 내 카드 새로 받기)
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BackLink } from "../../components/BackLink";
import { PlusIcon } from "../../components/Icons";
import { DeckHero } from "../../components/DeckHero";
import { Loading } from "../../components/Loading";
import { ThumbPlayer } from "../../components/ThumbPlayer";
import { Toast } from "../../components/Toast";
import { Modal } from "../../components/Modal";
import { LoginPrompt } from "../../features/auth/components/LoginPrompt/LoginPrompt";
import { useAuth } from "../../features/auth/useAuth";
import { CardRow } from "../../features/cards/components/CardRow/CardRow";
import { cardKeys } from "../../features/cards/queryKeys";
import { useCopiedCardIds } from "../../features/cards/hooks/useCopiedCardIds";
import { useCopyPublicCard, useCreateDeck, useSaveDeck } from "../../features/decks/hooks/useDeckMutations";
import { useDecks, usePublicDeck } from "../../features/decks/hooks/useDecks";
import type { PublicCard, PublicDeckDetail } from "../../features/decks/types";
import { coverBackground } from "../../lib/cover";
import { ApiError } from "../../lib/apiClient";
import { track } from "../../lib/busy";
import { loadYouTubeApi, youtubeLink } from "../../lib/youtube";
import styles from "./SharedDeckPage.module.css";
import { Avatar } from "../../components/Avatar";

export function SharedDeckPage() {
  const { deckId = "" } = useParams();
  const q = usePublicDeck(deckId);
  if (q.isPending) return <Loading label="덱을 불러오는 중…" />;
  if (q.isError)
    return (
      <div className={styles.page}>
        <BackLink to="/browse" label="둘러보기" />
        <p className={styles.empty}>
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
  const copy = useCopyPublicCard();
  const createDeck = useCreateDeck();
  const [newDeckName, setNewDeckName] = useState<string | null>(null); // 담기 모달에서 새 덱 이름 입력 중 (null = 입력 칸 닫힘)

  const isMine = session?.user.id === deck.ownerId; // 내가 공유한 덱
  const myCopy = myDecks.data?.find((d) => d.deck.sourceDeckId === deck.id)?.deck; // 이미 저장한 내 복사본

  const [askLogin, setAskLogin] = useState<string | null>(null); // 로그인 안내 모달 문구 (null = 닫힘)
  const [copyFor, setCopyFor] = useState<PublicCard | null>(null); // 카드 담기 모달 (어느 덱에 넣을지)
  const [copied, setCopied] = useState<Set<number>>(new Set()); // 이 화면에서 방금 담은 카드 id (내 카드 다시 받기 전 잠깐 바로 ✓)
  const copiedIds = useCopiedCardIds(!!session); // 12/6: 이미 내 카드에 담은 원본 카드 id 모음 → 다시 들어와도 ✓ 유지 (로그아웃이면 요청 안 함)
  const [toast, setToast] = useState<string | null>(null);
  const [playing, setPlaying] = useState<number | null>(null); // 지금 재생 중인 카드 id
  const [playError, setPlayError] = useState<{ id: number; message: string } | null>(null);

  // ▶를 누르는 순간 재생되게 YouTube 플레이어를 미리 불러 둠
  useEffect(() => {
    loadYouTubeApi().catch(() => {});
  }, []);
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

  // 담기 모달에서 새 덱 만들기 → 만든 덱에 바로 담기
  function createAndCopy(card: PublicCard) {
    const title = newDeckName?.trim();
    if (!title) return;
    void track(async () => {
      try {
        const made = await createDeck.mutateAsync({ title });
        await copyCard(card, made.id, title);
      } catch (e) {
        setToast(e instanceof Error ? e.message : "덱을 만들지 못했어요");
      }
    });
  }

  // 카드 한 장 담기: 고른 내 덱 맨 끝에 (deckId 없으면 정리 안 된 카드로)
  // track: 담기 + 내 카드 다시 받기가 끝날 때까지 가운데 로딩
  function copyCard(card: PublicCard, deckId?: number, deckTitle?: string) {
    setCopyFor(null);
    setNewDeckName(null);
    return track(async () => {
      try {
        await copy.mutateAsync({ publicDeckId: deck.id, cardId: card.id, deckId });
        await qc.invalidateQueries({ queryKey: cardKeys.all }); // 내 카드가 하나 늘어남
        setCopied((s) => new Set(s).add(card.id));
        const name = deckTitle ?? myDecks.data?.find((d) => d.deck.id === deckId)?.deck.title; // 방금 만든 덱은 아직 목록에 없어서 이름을 받음
        setToast(name ? `‘${name}’에 담았어요` : "‘정리 안 된 카드’에 담았어요");
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) setCopied((s) => new Set(s).add(card.id)); // 이미 있음 → ✓로
        setToast(e instanceof Error ? e.message : "담지 못했어요");
      }
    });
  }

  // 내가 만든 덱: 저장소에서 열기만 (학습은 저장소에서)
  // 그 외: 학습하기가 왼쪽 — 저장한 덱이면 기록되는 학습, 아니면 미리 학습(기록 안 됨)
  const actions = isMine ? (
    <Link to={`/decks/${deck.id}`} className={styles.primary}>
      내 저장소에서 열기
    </Link>
  ) : (
    <>
      <Link to={myCopy ? `/review?deck=${myCopy.id}` : `/browse/${deck.id}/study`} className={styles.primary}>
        <span aria-hidden="true">▶</span> 학습하기
      </Link>
      {myCopy ? (
        <Link to={`/decks/${myCopy.id}`} className={styles.outline}>
          내 저장소에서 열기
        </Link>
      ) : (
        <button type="button" className={styles.outline} onClick={onSave} disabled={save.isPending} aria-haspopup={session ? undefined : "dialog"}>
          {save.isPending ? "저장하는 중…" : <><PlusIcon size={14} /> 내 저장소에 저장</>}
        </button>
      )}
    </>
  );

  return (
    <div className={styles.page}>
      <BackLink to={from.backTo ?? "/browse"} label={from.backLabel ?? "둘러보기"} />

      <DeckHero
        coverUrl={deck.coverUrl}
        coverVideoId={cards[0]?.videoId ?? null}
        title={deck.title}
        meta={
          <>
            <span className={styles.author}>
              <Avatar name={owner?.name ?? ""} src={owner?.avatar} size={22} /> {/* 만든 사람 사진 (12/6) */}
              {owner?.name ?? "알 수 없음"}
            </span>
            <span>
              · 카드 {deck.cardCount}장 · 저장 {saves.toLocaleString("en-US")} {/* 몇 명이 저장했는지 (0이어도 보임) */}
            </span>
          </>
        }
        description={deck.description || undefined}
        actions={actions}
      />

      <section className={styles.cards}>
        {cards.length === 0 && <p className={styles.empty}>이 덱에는 아직 카드가 없어요.</p>}
        {cards.map((card) => {
          const isPlaying = playing === card.id;
          return (
            <CardRow
              key={card.id}
              card={{ ...card, memo: "" }} // 공유 덱 카드는 메모가 없음
              media={
                isPlaying ? (
                  <ThumbPlayer
                    key={`${card.id}-${card.startSeconds}-${card.endSeconds}`}
                    videoId={card.videoId}
                    start={card.startSeconds}
                    end={card.endSeconds}
                    onEnd={() => setPlaying((p) => (p === card.id ? null : p))}
                    onError={(message) => {
                      setPlaying(null);
                      setPlayError({ id: card.id, message });
                    }}
                  />
                ) : (
                  // 썸네일 가운데 ▶ (누르면 그 칸 안에서 재생)
                  <button
                    type="button"
                    className={styles.thumbPlay}
                    onClick={() => {
                      setPlaying(card.id);
                      setPlayError(null);
                    }}
                    aria-label={`장면 재생 · ${card.original}`}
                    title="이 장면 재생 · 저장 없이 들어볼 수 있어요"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6.5 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L8 4.64a1 1 0 0 0-1.5.86z" />
                    </svg>
                  </button>
                )
              }
              extra={
                playError?.id === card.id && (
                  <span className={styles.playError} role="alert">
                    ⚠ 재생할 수 없어요 · {playError.message}{" "}
                    <a href={youtubeLink(card.videoId, card.startSeconds)} target="_blank" rel="noreferrer">
                      YouTube에서 열기
                    </a>
                  </span>
                )
              }
              action={
                myCopy || copiedIds.has(card.id) || copied.has(card.id) ? ( // 덱 통째 저장 · 내 카드에 복사본 있음 · 방금 담음
                  <span className={styles.added} title="이미 내 카드에 있어요" aria-label="이미 내 카드에 있어요">
                    ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    className={styles.add}
                    onClick={() => (session ? setCopyFor(card) : setAskLogin("이 카드를 내 덱에 담으려면 로그인이 필요해요."))}
                    disabled={copy.isPending}
                    aria-label={`내 덱에 담기 · ${card.original}`}
                    title="이 카드만 내 덱에 담기"
                  >
                    <PlusIcon size={18} />
                  </button>
                )
              }
            />
          );
        })}
      </section>

      {askLogin && <LoginPrompt message={askLogin} onClose={() => setAskLogin(null)} />}
      {copyFor && (
        <Modal
          title="어느 덱에 담을까요?"
          onClose={() => {
            setCopyFor(null);
            setNewDeckName(null);
          }}
        >
          <div className={styles.pickList}>
            <p className={styles.pickQuote}>“{copyFor.original}”</p>
            {(myDecks.data ?? []).map((d) => (
              <button key={d.deck.id} type="button" className={styles.pickRow} onClick={() => copyCard(copyFor, d.deck.id)}>
                <span className={styles.pickCover} style={{ background: coverBackground(d.deck.coverUrl, d.coverVideoId) }} />
                <span className={styles.pickName}>{d.deck.title}</span>
              </button>
            ))}
            <button type="button" className={styles.pickRow} onClick={() => copyCard(copyFor)}>
              <span className={`${styles.pickCover} ${styles.pickLoose}`}>＋</span> {/* 저장소 "정리 안 된 카드"와 같은 표시 */}
              <span className={styles.pickName}>정리 안 된 카드로</span>
            </button>
            {/* 새 덱 만들고 담기: 누르면 이름 칸이 열림 → Enter 또는 만들기 */}
            {newDeckName === null ? (
              <button type="button" className={styles.pickRow} onClick={() => setNewDeckName("")}>
                <span className={`${styles.pickCover} ${styles.pickNew}`}>
                  <PlusIcon size={16} />
                </span>
                <span className={styles.pickName}>새 덱 만들고 담기</span>
              </button>
            ) : (
              <form
                className={styles.newDeck}
                onSubmit={(e) => {
                  e.preventDefault();
                  createAndCopy(copyFor);
                }}
              >
                <input
                  className={styles.newDeckInput}
                  autoFocus
                  maxLength={100}
                  placeholder={deck.title} // 공유 덱 이름을 예시로
                  value={newDeckName}
                  onChange={(e) => setNewDeckName(e.target.value)}
                  aria-label="새 덱 이름"
                />
                <button className={styles.newDeckBtn} disabled={!newDeckName.trim() || createDeck.isPending || copy.isPending}>
                  {createDeck.isPending ? "만드는 중…" : "만들기"}
                </button>
              </form>
            )}
          </div>
        </Modal>
      )}
      {toast && <Toast text={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
