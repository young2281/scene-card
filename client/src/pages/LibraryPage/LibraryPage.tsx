// pages/LibraryPage/LibraryPage.tsx — /library (오늘 저장 · 정리 안 된 카드) + /decks/:deckId (덱 하나). 왼쪽 목록 · 오른쪽 카드
// 여러 기능을 엮음: cards(카드 · 수정 · 삭제) · decks(덱 만들기 · 고치기 · 카드 넣기). 캐시 무효화도 여기서 함
// 주소: /library → 오늘 저장한 카드, /library?view=loose → 정리 안 된 카드, /decks/:deckId → 그 덱
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { PlusIcon } from "../../components/Icons";
import { Loading } from "../../components/Loading";
import { Modal, ModalActions } from "../../components/Modal";
import { ThumbPlayer } from "../../components/ThumbPlayer";
import { Toast } from "../../components/Toast";
import { CardEditor } from "../../features/cards/components/CardEditor/CardEditor";
import { CardRow } from "../../features/cards/components/CardRow/CardRow";
import { useDeleteCard } from "../../features/cards/hooks/useDeleteCard";
import { cardKeys } from "../../features/cards/queryKeys";
import type { Card } from "../../features/cards/types";
import {
  useCreateDeck,
  useDeleteDeck,
  useRemoveDeckCover,
  useSetDeckCards,
  useUpdateDeck,
  useUploadDeckCover,
} from "../../features/decks/hooks/useDeckMutations";
import { deckKeys } from "../../features/decks/queryKeys";
import type { MyDeckItem } from "../../features/decks/types";
import { CATEGORIES } from "../../lib/categories";
import { track } from "../../lib/busy";
import { coverBackground } from "../../lib/cover";
import { CoverError, resizeCover } from "../../lib/image";
import { reviewStatus } from "../../lib/time";
import { loadYouTubeApi, youtubeLink } from "../../lib/youtube";
import { useCardDecks } from "./useCardDecks";
import styles from "./LibraryPage.module.css";

type Mode = null | "del" | "put" | "add"; // 카드 고르기 모드: 삭제 · 덱에 넣기 · 다른 곳에서 가져오기
type Filter = "all" | "mine" | "saved";
type ImageDraft = { name: string; image: string; file?: File; category?: string }; // image: 화면 미리보기 · file: 새로 고른 파일 · category: 주제 (덱 편집만)

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "mine", label: "내가 만든 덱" },
  { value: "saved", label: "저장한 덱" },
];

const sameDay = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
const isDue = (c: Card) => reviewStatus(c.nextReviewAt).due;
const cover = (d: MyDeckItem): CSSProperties => ({ background: coverBackground(d.deck.coverUrl, d.coverVideoId) });
const toFile = (blob: Blob) => new File([blob], "cover.jpg", { type: "image/jpeg" }); // 줄인 이미지를 File로 (api가 File을 받음)

export function LibraryPage() {
  const { deckId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { cards, decks, unsorted, decksOf, isPending, error } = useCardDecks();

  const setDeckCards = useSetDeckCards();
  const createDeck = useCreateDeck();
  const updateDeck = useUpdateDeck();
  const deleteDeck = useDeleteDeck();
  const uploadCover = useUploadDeckCover();
  const removeCover = useRemoveDeckCover();
  const deleteCard = useDeleteCard();
  const [syncing, setSyncing] = useState(false); // 서버에 보내고 → 새 목록을 다 받을 때까지 true (가운데 로딩 · 버튼 막기)
  const busy = syncing;

  const [filter, setFilter] = useState<Filter>("all");
  const [mode, setMode] = useState<Mode>(null);
  const [sel, setSel] = useState<number[]>([]); // 고른 카드 id
  const [target, setTarget] = useState<number | null>(null); // "덱에 넣기" 대상 덱
  const [menu, setMenu] = useState<number | null>(null); // 메뉴가 열린 카드 id
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null); // 메뉴를 fixed로 띄울 위치
  const [playing, setPlaying] = useState<number | null>(null);
  const [playError, setPlayError] = useState<{ id: number; message: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null); // 위쪽 알림 문구
  const toastTimer = useRef<number | undefined>(undefined);

  const [editing, setEditing] = useState<Card | null>(null); // 수정 모달
  const [addFor, setAddFor] = useState<Card | null>(null); // 덱 고르기 모달
  const [addSel, setAddSel] = useState<number[]>([]);
  const [delFor, setDelFor] = useState<Card | null>(null); // 한 장 삭제 확인
  const [bulkDel, setBulkDel] = useState(false); // 여러 장 삭제 확인
  const [deckDraft, setDeckDraft] = useState<ImageDraft | null>(null); // 덱 편집 모달
  const [pickTopic, setPickTopic] = useState(false); // 공개하기 전 주제 고르기 모달
  const [newDeck, setNewDeck] = useState<ImageDraft | null>(null); // 새 덱 모달
  const [deckDel, setDeckDel] = useState(false);

  /* ---------- 보여 줄 목록 ---------- */
  const view = deckId ? Number(deckId) : params.get("view") === "loose" ? "loose" : "today";
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const myDecks = decks; // 저장한 덱도 저장한 뒤엔 내 덱 → 똑같이 넣기 · 빼기 · 편집
  const current = typeof view === "number" ? decks.find((d) => d.deck.id === view) : undefined;
  const isSaved = !!current?.deck.isSaved;
  const dueOf = (d: MyDeckItem) => d.cardIds.filter((id) => byId.get(id) && isDue(byId.get(id)!)).length;

  const own: Card[] = useMemo(() => {
    if (current) return current.cardIds.map((id) => byId.get(id)).filter((c): c is Card => !!c);
    if (view === "loose") return unsorted;
    return cards.filter((c) => sameDay(c.createdAt));
  }, [current, view, cards, unsorted, byId]);

  const nSel = sel.length;
  const targetId = myDecks.some((d) => d.deck.id === target) ? target : (myDecks[0]?.deck.id ?? null);
  const nameOf = (id: number) => decks.find((d) => d.deck.id === id)?.deck.title ?? "";
  const myDeckIdsOf = (cardId: number) => decksOf(cardId).map((d) => d.id);

  /* ---------- 공통 도우미 ---------- */
  const say = (text: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = window.setTimeout(() => setToast(null), 7000); // 7초 뒤 사라짐
  };
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // 카드 메뉴: 바깥을 누르거나 스크롤하면 닫음
  useEffect(() => {
    if (menu === null) return;
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  // ▶를 누르는 순간 재생되게 YouTube 플레이어를 미리 불러 둠
  useEffect(() => {
    loadYouTubeApi().catch(() => {});
  }, []);

  const go = (to: string) => {
    navigate(to);
    setMode(null);
    setSel([]);
    setMenu(null);
  };

  // 서버 작업 → 카드 · 덱 목록을 새로 받을 때까지 기다림 (그동안 가운데 로딩). 실패하면 문구만 띄우고 false
  const run = async (job: () => Promise<unknown>, fail = "서버에 저장하지 못했어요 · 잠시 후 다시 해 주세요") => {
    if (syncing) return false; // 처리 중이면 무시 (두 번 눌림 방지)
    setSyncing(true);
    // track: 끝날 때까지 가운데 로딩(GlobalLoading)
    return track(async () => {
      try {
        await job();
        return true;
      } catch (e) {
        say(e instanceof Error && e.message ? e.message : fail);
        return false;
      } finally {
        // 성공이든 실패든 서버 기준 목록으로 맞춤. invalidateQueries는 다시 받기가 끝나야 끝남
        await Promise.all([qc.invalidateQueries({ queryKey: cardKeys.all }), qc.invalidateQueries({ queryKey: deckKeys.all })]);
        setSyncing(false);
      }
    });
  };

  // 덱들의 카드 구성을 한꺼번에 바꿈: [덱 id, 새 카드 id 목록][]
  const applyMembers = (changes: [number, number[]][]) =>
    run(async () => {
      await Promise.all(changes.map(([id, cardIds]) => setDeckCards.mutateAsync({ id, cardIds })));
    });

  /* ---------- 고르기 모드에서 보여 줄 카드 묶음 ---------- */
  const groups: { title?: string; cards: Card[] }[] = useMemo(() => {
    if (mode !== "add") return [{ cards: own }];
    const seen = new Set(own.map((c) => c.id)); // 이미 있는 카드 · 여러 덱에 든 같은 카드는 한 번만
    const take = (cs: Card[]) => cs.filter((c) => !seen.has(c.id) && seen.add(c.id));
    const out = [{ title: "정리 안 된 카드", cards: take(unsorted) }];
    decks.forEach((d) => {
      if (d.deck.id === view) return;
      const cs = take(d.cardIds.map((id) => byId.get(id)).filter((c): c is Card => !!c));
      if (cs.length) out.push({ title: d.deck.title + " · 원래 덱에도 그대로 남아요", cards: cs });
    });
    return out.filter((g) => g.cards.length);
  }, [mode, own, unsorted, decks, view, byId]);
  const isEmpty = groups.every((g) => g.cards.length === 0);

  // 머리말: 이름 + 그 아래 한 줄(주제 동그라미 · 안내). 주제가 없는 덱은 동그라미 없음
  const categoryLabel = (v?: string | null) => CATEGORIES.find((c) => c.value === v)?.label;
  const head: { title: string; category?: string; sub: string; cover: CSSProperties } = current
    ? {
        title: current.deck.title,
        category: categoryLabel(current.deck.category),
        sub: dueOf(current) ? `오늘 복습할 카드 ${dueOf(current)}장` : current.deck.cardCount ? "복습 완료" : "카드 없음",
        cover: cover(current),
      }
    : view === "loose"
      ? { title: "정리 안 된 카드", sub: "덱을 정하지 않고 저장한 카드예요 · 여기서 바로 정리해요", cover: { background: "var(--elevated)" } }
      : { title: "오늘 저장한 카드", sub: "확장에서 저장한 카드를 바로 확인하고 다듬어요", cover: { background: "var(--pink)" } };

  /* ---------- 카드 동작 ---------- */
  const toggleSel = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  // ▶: 그 카드 썸네일 안에서 장면 구간 재생 (한 번에 하나, 다시 누르면 멈춤)
  const preview = (id: number) => {
    setPlaying((p) => (p === id ? null : id));
    setPlayError(null);
    setMenu(null);
  };

  // 카드 한 장을 고른 덱들에 넣기 · 빼기
  const saveAdd = () => {
    if (!addFor) return;
    const id = addFor.id;
    const want = addSel;
    const was = myDeckIdsOf(id);
    setAddFor(null);
    setAddSel([]);

    const changes: [number, number[]][] = [];
    myDecks.forEach(({ deck, cardIds }) => {
      const has = cardIds.includes(id);
      const on = want.includes(deck.id);
      if (on && !has) changes.push([deck.id, [...cardIds, id]]);
      if (!on && has) changes.push([deck.id, cardIds.filter((x) => x !== id)]);
    });
    const added = want.filter((n) => !was.includes(n));
    const removed = was.filter((n) => !want.includes(n));
    const msg = !want.length
      ? "어느 덱에도 없어서 ‘정리 안 된 카드’로 옮겼어요"
      : removed.length && added.length
        ? `‘${nameOf(added[0])}’${added.length > 1 ? ` 외 ${added.length - 1}개` : ""}로 옮겼어요`
        : added.length
          ? `‘${nameOf(added[0])}’${added.length > 1 ? ` 외 ${added.length - 1}개 덱` : ""}에 넣었어요`
          : removed.length
            ? `‘${nameOf(removed[0])}’에서 뺐어요`
            : "바뀐 게 없어요";
    if (!changes.length) return say(msg);
    void applyMembers(changes).then((ok) => ok && say(msg));
  };

  // 카드 완전히 삭제 (담긴 모든 덱 · 복습 기록에서도 사라짐)
  const removeCards = async (ids: number[]) => {
    const ok = await run(async () => {
      await Promise.all(ids.map((id) => deleteCard.mutateAsync(id)));
    }, "카드를 지우지 못했어요 · 잠시 후 다시 해 주세요");
    if (ok) say(ids.length === 1 ? "카드를 완전히 삭제했어요 · 모든 내 덱에서 사라졌어요" : `카드 ${ids.length}장을 삭제했어요`);
  };

  // 정리 안 된 카드 → 고른 덱에 넣기
  const doPut = () => {
    const to = myDecks.find((d) => d.deck.id === targetId);
    if (!nSel || !to) return;
    const add = sel.filter((id) => !to.cardIds.includes(id));
    const count = nSel;
    setMode(null);
    setSel([]);
    void applyMembers([[to.deck.id, [...to.cardIds, ...add]]]).then(
      (ok) => ok && say(`‘${to.deck.title}’에 카드 ${count}장을 넣었어요`),
    );
  };

  // 다른 곳의 카드를 이 덱으로 가져오기
  const doAdd = () => {
    if (!nSel || !current) return;
    const add = sel.filter((id) => !current.cardIds.includes(id));
    setMode(null);
    setSel([]);
    void applyMembers([[current.deck.id, [...current.cardIds, ...add]]]).then(
      (ok) => ok && say(`카드 ${add.length}장을 가져왔어요`),
    );
  };

  /* ---------- 덱 동작 ---------- */
  const togglePublic = () => {
    if (!current) return;
    const on = !current.deck.isPublic;
    if (on && !current.deck.category) return setPickTopic(true); // 주제가 없으면 먼저 고르게 함 (서버도 막음)
    void run(() => updateDeck.mutateAsync({ id: current.deck.id, patch: { isPublic: on } })).then(
      (ok) => ok && say(on ? "덱을 공개했어요 · 다른 사람이 검색에서 찾아 저장할 수 있어요" : "덱을 비공개로 바꿨어요"),
    );
  };

  // 주제를 고르고 공개 (공개 전 · 주제 없이 이미 공개된 덱 둘 다)
  const publishWith = (category: string) => {
    if (!current) return;
    setPickTopic(false);
    void run(() => updateDeck.mutateAsync({ id: current.deck.id, patch: { isPublic: true, category } })).then(
      (ok) => ok && say("덱을 공개했어요 · 다른 사람이 검색에서 찾아 저장할 수 있어요"),
    );
  };

  const saveDeckEdit = () => {
    if (!current || !deckDraft) return;
    const { id, title, coverUrl } = current.deck;
    const name = deckDraft.name.trim() || title;
    const { image, file } = deckDraft;
    setDeckDraft(null);
    void run(async () => {
      const topic = deckDraft.category ?? "";
      if (name !== title || topic !== current.deck.category)
        await updateDeck.mutateAsync({ id, patch: { title: name, category: topic } }); // 공개 중에 주제를 비우면 서버가 400
      if (file) await uploadCover.mutateAsync({ id, file: toFile(await resizeCover(file)) }); // 큰 이미지는 2MB 안으로 줄여서
      else if (!image && coverUrl) await removeCover.mutateAsync(id);
    });
  };

  // 내 덱 삭제: 카드는 안 지움. 이 덱에만 있던 카드는 '정리 안 된 카드'가 됨
  const removeDeck = () => {
    if (!current) return;
    const { id, title } = current.deck;
    setDeckDel(false);
    go("/library");
    void run(() => deleteDeck.mutateAsync({ id })).then((ok) => ok && say(`‘${title}’ 덱을 삭제했어요`));
  };

  const submitNewDeck = async () => {
    const name = newDeck?.name.trim();
    if (!newDeck || !name) return;
    const title = decks.some((d) => d.deck.title === name) ? `${name} (2)` : name; // 같은 이름이면 (2)
    const { file } = newDeck;
    let newId = 0;
    let coverFail = ""; // 표지만 실패해도 덱은 남김
    const ok = await run(async () => {
      const deck = await createDeck.mutateAsync({ title });
      newId = deck.id;
      if (file) {
        try {
          await uploadCover.mutateAsync({ id: deck.id, file: toFile(await resizeCover(file)) });
        } catch (e) {
          coverFail = e instanceof CoverError || e instanceof Error ? e.message : "표지를 올리지 못했어요";
        }
      }
    }, "덱을 만들지 못했어요");
    if (!ok) return;
    setNewDeck(null);
    setFilter("all");
    go(`/decks/${newId}`);
    say(coverFail ? `‘${title}’ 덱은 만들었어요 · ${coverFail}` : `‘${title}’ 덱을 만들었어요`);
  };

  // 고른 이미지: 미리보기 주소와 파일을 같이 넘김 (파일은 저장할 때 서버로)
  const readImage = (e: ChangeEvent<HTMLInputElement>, set: (file: File, preview: string) => void) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // 같은 파일을 다시 골라도 반응하게
    if (!file) return;
    const r = new FileReader();
    r.onload = () => set(file, String(r.result));
    r.readAsDataURL(file);
  };

  /* ---------- 화면 ---------- */
  const canOrganize = view === "loose" && own.length > 0;
  const barLabel = nSel ? `${nSel}장 선택됨` : "카드를 눌러 골라요";
  const sidebarDecks = decks.filter((d) => filter === "all" || (filter === "saved") === d.deck.isSaved);
  const cancelMode = () => {
    setMode(null);
    setSel([]);
  };

  return (
    <div className={styles.layout}>
      {/* 왼쪽: 내 저장소 목록 */}
      <aside className={styles.side} aria-label="내 덱 목록">
        <div className={styles.sideHead}>
          <h1 className={styles.sideTitle}>내 저장소</h1>
          <button type="button" className={styles.newDeck} aria-haspopup="dialog" onClick={() => setNewDeck({ name: "", image: "" })}>
            <PlusIcon size={14} />새 덱
          </button>
        </div>

        <div className={styles.specials}>
          <SideRow
            on={view === "today"}
            glyph="★"
            glyphStyle={{ background: "var(--accent)", color: "#000" }}
            name="오늘 저장한 카드"
            meta={`${cards.filter((c) => sameDay(c.createdAt)).length}장 · 확장에서 방금 저장`}
            due={cards.filter((c) => sameDay(c.createdAt) && isDue(c)).length}
            onClick={() => go("/library")}
          />
          <SideRow
            on={view === "loose"}
            glyph="＋"
            glyphStyle={{ background: "var(--elevated)", color: "var(--text-2)" }}
            name="정리 안 된 카드"
            meta={`${unsorted.length}장 · 아직 덱에 넣지 않음`}
            due={unsorted.filter(isDue).length}
            onClick={() => go("/library?view=loose")}
          />
        </div>

        <div className={styles.filters} role="group" aria-label="덱 종류">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              className={filter === f.value ? `${styles.chip} ${styles.chipOn}` : styles.chip}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className={styles.deckList}>
          {sidebarDecks.map((d) => (
            <SideRow
              key={d.deck.id}
              on={view === d.deck.id}
              cover={cover(d)}
              name={d.deck.title}
              meta={d.deck.isSaved ? `저장한 덱 · ${d.deck.cardCount}장` : `내 덱 · ${d.deck.cardCount}장`}
              due={dueOf(d)}
              onClick={() => go(`/decks/${d.deck.id}`)}
            />
          ))}
        </div>
      </aside>

      {/* 오른쪽: 고른 목록의 카드 */}
      <section className={styles.main} aria-label={head.title}>
        {isPending && <Loading label="내 저장소를 불러오는 중…" />}
        {error && (
          <div className={styles.offline} role="status">
            카드를 불러오지 못했어요 · {error.message}
          </div>
        )}

        <div className={styles.mainHead}>
          <div className={styles.headCover} style={head.cover} />
          <div className={styles.headText}>
            <h2 className={styles.headTitle}>{head.title}</h2>
            <div className={styles.headMeta}>
              {head.category && <span className={styles.categoryPill}>{head.category}</span>}
              <span className={styles.headSub}>{head.sub}</span>
            </div>
          </div>
          <div className={styles.headActions}>
            {current && own.length > 0 && (
              <Link to={`/review?deck=${current.deck.id}`} className={styles.review}>
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                학습하기
              </Link>
            )}
            {current && (
              <>
                <button
                  type="button"
                  className={styles.outline}
                  aria-haspopup="dialog"
                  onClick={() => setDeckDraft({ name: current.deck.title, image: current.deck.coverUrl ?? "", category: current.deck.category })}
                >
                  덱 편집
                </button>
                {own.length > 0 && !isSaved && ( // 저장한 덱은 공개 못 함 (서버가 막음: 남의 덱을 내 이름으로 다시 공유 X)
                  <button
                    type="button"
                    aria-pressed={current.deck.isPublic}
                    className={current.deck.isPublic ? `${styles.outline} ${styles.public}` : styles.outline}
                    onClick={togglePublic}
                  >
                    {current.deck.isPublic ? "공개 중" : "공개하기"}
                  </button>
                )}
                {current.deck.isPublic && !current.deck.category && ( // 예전에 주제 없이 공개한 덱
                  <button type="button" className={`${styles.outline} ${styles.needTopic}`} onClick={() => setPickTopic(true)}>
                    주제 고르기
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* 동작 막대 */}
        <div className={styles.bar}>
          {mode === null && (
            <>
              <span className={styles.barText}>카드 {own.length}장</span>
              {canOrganize && (
                <>
                  <button type="button" className={`${styles.barBtn} ${styles.barDanger}`} onClick={() => setMode("del")}>
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                    </svg>
                    삭제
                  </button>
                  <button type="button" className={`${styles.barBtn} ${styles.barPink}`} onClick={() => setMode("put")}>
                    <PlusIcon size={14} />덱에 넣어 정리하기
                  </button>
                </>
              )}
            </>
          )}
          {mode === "del" && (
            <>
              <span className={`${styles.barText} ${styles.barWarn}`}>삭제할 카드를 골라 주세요 · {barLabel}</span>
              <button type="button" className={styles.barBtn} onClick={cancelMode}>취소</button>
              <button type="button" className={`${styles.barMain} ${styles.mainDanger}`} disabled={!nSel} onClick={() => setBulkDel(true)}>
                {nSel ? `${nSel}장 삭제` : "삭제"}
              </button>
            </>
          )}
          {mode === "put" && (
            <>
              <label className={styles.targetPick}>
                <span>넣을 덱</span>
                <select value={targetId ?? ""} onChange={(e) => setTarget(Number(e.target.value))} aria-label="넣을 덱">
                  {myDecks.map((d) => (
                    <option key={d.deck.id} value={d.deck.id}>
                      {d.deck.title}
                    </option>
                  ))}
                </select>
              </label>
              <span className={styles.barText2}>{barLabel}</span>
              <button type="button" className={styles.barBtn} onClick={cancelMode}>취소</button>
              <button type="button" className={styles.barMain} disabled={!nSel || !targetId} onClick={doPut}>
                {nSel ? `${nSel}장 넣기` : "넣기"}
              </button>
            </>
          )}
          {mode === "add" && (
            <>
              <span className={`${styles.barText} ${styles.barPinkText}`}>정리 안 된 카드나 다른 덱에서 가져올 카드를 골라 주세요 · {barLabel}</span>
              <button type="button" className={styles.barBtn} onClick={cancelMode}>취소</button>
              <button type="button" className={styles.barMain} disabled={!nSel} onClick={doAdd}>
                {nSel ? `${nSel}장 가져오기` : "가져오기"}
              </button>
            </>
          )}
        </div>

        {/* 카드 목록 */}
        <div className={styles.cards}>
          {isEmpty && !isPending && (
            <div className={styles.empty}>
              <span className={styles.emptyText}>
                {mode === "add"
                  ? "가져올 수 있는 카드가 없어요"
                  : view === "loose"
                    ? "정리 안 된 카드를 모두 정리했어요"
                    : view === "today"
                      ? "오늘 저장한 카드가 아직 없어요\n유튜브에서 문장을 저장해 보세요"
                      : current
                        ? "아직 카드가 없어요\n확장에서 저장할 때 이 덱을 고르거나, 이미 저장한 카드를 가져와 보세요"
                        : "아직 카드가 없어요"}
              </span>
              {current && !mode && (
                <button type="button" className={styles.fill} onClick={() => setMode("add")}>
                  <PlusIcon size={14} />이미 저장된 카드 가져오기
                </button>
              )}
            </div>
          )}

          {groups.map((g, gi) => (
            <div key={g.title ?? gi}>
              {g.title && <span className={styles.groupTitle}>{g.title}</span>}
              {g.cards.map((c) => {
                const selectable = mode !== null;
                const isSel = sel.includes(c.id);
                const red = mode === "del";
                const status = reviewStatus(c.nextReviewAt);
                const inDeck = decksOf(c.id)[0]?.title; // 오늘 저장한 카드 옆에 보일 덱 이름
                return (
                  <div
                    key={c.id}
                    className={isSel ? `${styles.card} ${red ? styles.cardDel : styles.cardSel}` : styles.card}
                    style={{ cursor: selectable ? "pointer" : "default" }}
                    onClick={selectable ? () => toggleSel(c.id) : undefined}
                  >
                    <CardRow
                      card={c}
                      lead={
                        selectable && (
                          <span className={isSel ? `${styles.check} ${red ? styles.checkRed : styles.checkOn}` : styles.check}>
                            {isSel && <Tick />}
                          </span>
                        )
                      }
                      media={
                        !selectable &&
                        playing === c.id && (
                          <ThumbPlayer
                            key={`${c.id}-${c.startSeconds}-${c.endSeconds}`}
                            videoId={c.videoId}
                            start={c.startSeconds}
                            end={c.endSeconds}
                            onEnd={() => setPlaying((p) => (p === c.id ? null : p))}
                            onError={(message) => {
                              setPlaying(null);
                              setPlayError({ id: c.id, message });
                            }}
                          />
                        )
                      }
                      extra={
                        <>
                          <span className={status.due ? styles.reviewDue : styles.reviewNext}>{status.text}</span>
                          {view === "today" && (
                            <span className={styles.tag}>
                              ‘{inDeck ?? "정리 안 된 카드"}’ ·{" "}
                              {new Date(c.createdAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          )}
                          {playError?.id === c.id && (
                            <span className={styles.playError} role="alert">
                              ⚠ 재생할 수 없어요 · {playError.message}{" "}
                              <a href={youtubeLink(c.videoId, c.startSeconds)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                                YouTube에서 열기
                              </a>
                            </span>
                          )}
                        </>
                      }
                      action={
                        !selectable && (
                          <>
                            <button
                              type="button"
                              className={playing === c.id ? `${styles.round} ${styles.roundOn}` : styles.round}
                              aria-label={`${playing === c.id ? "재생 멈추기" : "장면 재생"} · ${c.original}`}
                              title="이 장면 재생 · 끝나면 멈춰요"
                              onClick={() => preview(c.id)}
                            >
                              {playing === c.id ? (
                                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                  <rect x="5" y="5" width="14" height="14" rx="2" />
                                </svg>
                              ) : (
                                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 2 }}>
                                  <path d="M8 5v14l11-7z" />
                                </svg>
                              )}
                            </button>
                              <button
                                type="button"
                                className={menu === c.id ? `${styles.more} ${styles.moreOn}` : styles.more}
                                aria-label="카드 메뉴"
                                aria-haspopup="menu"
                                aria-expanded={menu === c.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (menu === c.id) return setMenu(null);
                                  const r = e.currentTarget.getBoundingClientRect();
                                  setMenuPos({ top: r.bottom + 4, left: Math.max(8, r.right - 200) }); // 메뉴(너비 200) 오른쪽을 버튼에 맞춤
                                  setMenu(c.id);
                                }}
                              >
                                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                  <circle cx="5" cy="12" r="1.8" />
                                  <circle cx="12" cy="12" r="1.8" />
                                  <circle cx="19" cy="12" r="1.8" />
                                </svg>
                              </button>
                          </>
                        )
                      }
                    />

                    {!selectable && menu === c.id && menuPos && (
                      <div role="menu" aria-label="카드 메뉴" className={styles.menu} style={menuPos} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.menuItem}
                          onClick={() => {
                            setMenu(null);
                            setAddFor(c);
                            setAddSel(myDeckIdsOf(c.id));
                          }}
                        >
                          덱 옮기기 · 고르기
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.menuItem}
                          onClick={() => {
                            setMenu(null);
                            setEditing(c);
                          }}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className={`${styles.menuItem} ${styles.menuDanger}`}
                          onClick={() => {
                            setMenu(null);
                            setDelFor(c);
                          }}
                        >
                          완전히 삭제
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {/* ---- 모달들 ---- */}
      {editing && (
        <Modal title="카드 수정" onClose={() => setEditing(null)}>
          <CardEditor
            card={editing}
            onDone={() => {
              setEditing(null);
              void run(async () => {}).then((ok) => ok && say("카드를 수정했어요 · 이 카드가 담긴 내 덱 모두에 반영돼요")); // 새 목록 받을 때까지 로딩
            }}
          />
        </Modal>
      )}

      {addFor && (
        <Modal title={current ? "덱 옮기기 · 고르기" : "내 덱에 넣기"} onClose={() => setAddFor(null)}>
          <div>
            <p className={styles.warn}>
              “{addFor.original}” — 체크한 덱에만 들어가요{current ? " · 지금 덱을 빼면 다른 덱으로 옮겨져요" : ""}
            </p>
            <div className={styles.pickList}>
              {myDecks.map((d) => {
                const on = addSel.includes(d.deck.id);
                return (
                  <button
                    key={d.deck.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={styles.pickRow}
                    onClick={() => setAddSel((a) => (on ? a.filter((x) => x !== d.deck.id) : [...a, d.deck.id]))}
                  >
                    <span className={styles.pickCover} style={cover(d)} />
                    <span className={styles.pickName}>
                      {d.deck.title}
                      {d.deck.id === view && <small>지금 보고 있는 덱</small>}
                    </span>
                    <span className={on ? `${styles.check} ${styles.checkGreen}` : styles.check}>{on && <Tick />}</span>
                  </button>
                );
              })}
            </div>
            <ModalActions confirmLabel="완료" busy={busy} onConfirm={saveAdd} onCancel={() => setAddFor(null)} />
          </div>
        </Modal>
      )}

      {delFor && (
        <Modal title="이 카드를 완전히 삭제할까요?" onClose={() => setDelFor(null)}>
          <div>
            <p className={styles.quote}>“{delFor.original}”</p>
            <p className={styles.warn}>
              이 카드가 들어 있는 모든 내 덱과 복습 기록에서 사라져요. 한 덱에서만 빼려면 ‘덱 옮기기’에서 그 덱의 체크를 풀어 주세요.
            </p>
            <ModalActions
              confirmLabel="완전히 삭제"
              tone="danger"
              busy={busy}
              onCancel={() => setDelFor(null)}
              onConfirm={() => {
                const id = delFor.id;
                setDelFor(null);
                void removeCards([id]);
              }}
            />
          </div>
        </Modal>
      )}

      {bulkDel && (
        <Modal title={`카드 ${nSel}장을 삭제할까요?`} onClose={() => setBulkDel(false)}>
          <div>
            <p className={styles.warn}>고른 카드는 모든 덱과 복습 기록에서 사라지고, 되돌릴 수 없어요.</p>
            <ModalActions
              confirmLabel={`${nSel}장 삭제`}
              tone="danger"
              busy={busy}
              onCancel={() => setBulkDel(false)}
              onConfirm={() => {
                const ids = sel;
                setBulkDel(false);
                cancelMode();
                void removeCards(ids);
              }}
            />
          </div>
        </Modal>
      )}

      {deckDraft && current && (
        <Modal title="덱 편집" onClose={() => setDeckDraft(null)}>
          <div className={styles.form}>
            <div className={styles.imageRow}>
              <label className={styles.coverPick} title="덱 이미지 바꾸기" style={{ background: coverBackground(deckDraft.image || null, current.coverVideoId) }}>
                <input
                  type="file"
                  accept="image/*"
                  aria-label="덱 이미지 바꾸기"
                  className={styles.fileHidden}
                  onChange={(e) => readImage(e, (file, url) => setDeckDraft((d) => d && { ...d, image: url, file }))}
                />
              </label>
              <div className={styles.imageText}>
                <span>표지를 눌러 이미지를 바꿔요</span>
                {deckDraft.image && (
                  <button type="button" className={styles.smallBtn} onClick={() => setDeckDraft({ ...deckDraft, image: "", file: undefined })}>
                    이미지 빼기 · 영상 썸네일로
                  </button>
                )}
              </div>
            </div>
            <input
              className={`${styles.field} ${styles.fieldName}`}
              type="text"
              aria-label="덱 이름"
              value={deckDraft.name}
              onChange={(e) => setDeckDraft({ ...deckDraft, name: e.target.value })}
            />
            <div className={styles.topics} role="group" aria-label="주제">
              <span className={styles.topicsLabel}>주제{current.deck.isPublic ? " (공개 중이라 꼭 골라야 해요)" : " (공개할 때 필요해요)"}</span>
              {CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={deckDraft.category === c.value}
                  className={deckDraft.category === c.value ? `${styles.chip} ${styles.chipOn}` : styles.chip}
                  onClick={() => setDeckDraft({ ...deckDraft, category: deckDraft.category === c.value ? "" : c.value })}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.deckDelete}
              onClick={() => {
                setDeckDraft(null);
                setDeckDel(true);
              }}
            >
              덱 삭제
            </button>
            <ModalActions confirmLabel="저장" busy={busy} onConfirm={saveDeckEdit} onCancel={() => setDeckDraft(null)} />
          </div>
        </Modal>
      )}

      {deckDel && current && (
        <Modal title={`‘${current.deck.title}’ 덱을 삭제할까요?`} onClose={() => setDeckDel(false)}>
          <div>
            <p className={styles.warn}>이 덱에만 있던 카드는 정리 안 된 카드로 옮겨져요. 다른 덱에도 들어 있는 카드는 그 덱에 그대로 남아요.</p>
            <ModalActions confirmLabel="덱 삭제" tone="danger" busy={busy} onConfirm={removeDeck} onCancel={() => setDeckDel(false)} />
          </div>
        </Modal>
      )}

      {pickTopic && current && (
        <Modal title="어떤 주제의 덱인가요?" onClose={() => setPickTopic(false)}>
          <div className={styles.form}>
            <p className={styles.warn}>공유 덱은 주제를 골라야 공개할 수 있어요 · 둘러보기에서 이 주제로 찾을 수 있어요</p>
            <div className={styles.topics} role="group" aria-label="주제">
              {CATEGORIES.map((c) => (
                <button key={c.value} type="button" className={styles.chip} onClick={() => publishWith(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {newDeck && (
        <Modal title="새 덱 만들기" onClose={() => setNewDeck(null)}>
          <div className={styles.form}>
            <div className={styles.imageRow}>
              <label
                className={styles.coverPick}
                title="덱 이미지 올리기"
                style={newDeck.image ? { background: `center / cover url("${newDeck.image}")` } : undefined}
              >
                {!newDeck.image && (
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <circle cx="9" cy="10" r="2" />
                    <path d="M21 16l-5-5-8 8" />
                  </svg>
                )}
                <input
                  type="file"
                  accept="image/*"
                  aria-label="덱 이미지 올리기"
                  className={styles.fileHidden}
                  onChange={(e) => readImage(e, (file, url) => setNewDeck((d) => d && { ...d, image: url, file }))}
                />
              </label>
              <div className={styles.imageText}>
                <span>덱 이미지 (선택)</span>
                <small>안 올리면 첫 카드의 영상 썸네일이 표지가 돼요</small>
              </div>
            </div>
            <input
              className={`${styles.field} ${styles.fieldName}`}
              type="text"
              autoFocus
              placeholder="덱 이름 · 예: 여행 표현"
              aria-label="덱 이름"
              value={newDeck.name}
              onChange={(e) => setNewDeck({ ...newDeck, name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && void submitNewDeck()}
            />
            <ModalActions confirmLabel="만들기" busy={busy} onConfirm={() => void submitNewDeck()} onCancel={() => setNewDeck(null)} />
          </div>
        </Modal>
      )}

      {toast && <Toast text={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

function Tick() {
  return (
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0e0f13" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

type SideRowProps = {
  on: boolean;
  name: string;
  meta: string;
  onClick: () => void;
  glyph?: string; // ★ · ＋ 같은 글자 아이콘
  glyphStyle?: CSSProperties;
  cover?: CSSProperties; // 덱 표지
  due?: number; // 복습할 카드 수 (0이면 안 보임)
};

// 왼쪽 목록 한 줄
function SideRow({ on, name, meta, onClick, glyph, glyphStyle, cover, due }: SideRowProps) {
  return (
    <button type="button" aria-current={on ? "page" : undefined} className={on ? `${styles.sideRow} ${styles.sideRowOn}` : styles.sideRow} onClick={onClick}>
      {glyph ? <span className={styles.glyph} style={glyphStyle}>{glyph}</span> : <span className={styles.sideCover} style={cover} />}
      <span className={styles.sideText}>
        <span className={styles.sideName}>{name}</span>
        <span className={styles.sideMeta}>{meta}</span>
      </span>
      {!!due && (
        <span className={styles.due} title="복습할 카드">
          {due}
        </span>
      )}
    </button>
  );
}
