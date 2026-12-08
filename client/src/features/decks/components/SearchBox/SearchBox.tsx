// features/decks/components/SearchBox/SearchBox.tsx — 공유 덱 검색창
// 12/7 (B안): Nav 가운데 → 홈 주제 칩 줄(🔍로 펼침) · 검색 결과 화면 칩 줄 앞으로 옮김
// 누르면 아래에 상자가 열림: 입력 없음 → 최근 검색, 입력 있음 → 맞는 공유 덱 미리 보기
// Enter 또는 "찾기" → /browse?q=검색어 (검색 결과 화면, 빈 검색어는 무시), 덱을 누르면 → /browse/:deckId
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { usePublicDecks } from "../../hooks/useDecks";
import { addSearch, clearSearches, removeSearch, useSearchHistory } from "../../../../lib/searchHistory";
import { coverBackground } from "../../../../lib/cover";
import styles from "./SearchBox.module.css";
import { Avatar } from "../../../../components/Avatar";

type Props = {
  initial?: string; // 처음 채워 둘 검색어 (결과 화면에서 지금 검색어)
  active?: boolean; // 결과 화면에 있는 동안 강조
  autoFocus?: boolean; // 12/7: 홈에서 🔍로 펼치자마자 바로 입력하게
};

const MAX_RESULTS = 6;
const BACK_LABELS: Record<string, string> = { "/": "홈", "/library": "내 저장소", "/browse": "검색 결과" };

export function SearchBox({ initial = "", active = false, autoFocus = false }: Props) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);
  const composing = useRef(false); // 한글 조합 중인지 (조합 중 Enter는 검색으로 안 침)
  const listId = useId();
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus(); // 처음 그려질 때 한 번만
  }, [autoFocus]);

  const [text, setText] = useState(initial);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1); // ↑↓로 고른 줄 (-1 = 없음)
  const history = useSearchHistory();

  const q = text.trim();
  // 타자 칠 때마다 요청하지 않게 250ms 기다렸다가 검색어를 넘김
  const [debounced, setDebounced] = useState(q);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q), 250);
    return () => window.clearTimeout(t);
  }, [q]);
  const { data: found = [] } = usePublicDecks({ q: debounced }, !!debounced); // 검색어가 있을 때만 요청함
  const results = q ? found.slice(0, MAX_RESULTS) : [];
  const count = q ? results.length : history.length; // ↑↓로 오갈 수 있는 줄 수

  const close = () => {
    setOpen(false);
    setCursor(-1);
  };

  const runSearch = (term: string) => {
    const t = term.trim();
    if (!t) return; // 빈 검색어는 무시 (12/6: 둘러보기 화면이 없어져서 갈 곳 없음)
    setText(t);
    close();
    inputRef.current?.blur();
    addSearch(t);
    navigate(`/browse?q=${encodeURIComponent(t)}`);
  };

  const openDeck = (id: number) => {
    close();
    inputRef.current?.blur();
    // 덱을 보고 나면 지금 보던 화면으로 돌아갈 수 있게 기억해 둠
    navigate(`/browse/${id}`, { state: { backTo: `${pathname}${search}`, backLabel: BACK_LABELS[pathname] ?? "이전 화면" } });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (composing.current) return;
    if (cursor >= 0) {
      if (q) openDeck(results[cursor].deck.id);
      else runSearch(history[cursor]);
      return;
    }
    runSearch(text);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (composing.current || e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      if (count) setCursor((c) => (c + 1) % count);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (count) setCursor((c) => (c <= 0 ? count - 1 : c - 1));
    } else if (e.key === "Escape") {
      close();
      inputRef.current?.blur();
    }
  };

  return (
    <form
      role="search"
      className={styles.wrap}
      onSubmit={onSubmit}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close(); // 검색창 밖으로 나가면 상자 닫음
      }}
    >
      <div className={active || open ? `${styles.bar} ${styles.barActive}` : styles.bar} onClick={() => inputRef.current?.focus()}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="검색하기"
          aria-expanded={open}
          aria-controls={listId}
          autoComplete="off"
          className={styles.input}
          // placeholder="표현, 주제, 영상 제목으로 찾기" ← 12/8 주석: 폰에서 너무 길어서
          placeholder="주제로 찾기"
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setCursor(-1);
          }}
          onKeyDown={onKeyDown}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => (composing.current = false)}
          onBlur={() => (composing.current = false)}
        />
        {text && (
          <button
            type="button"
            className={styles.clear}
            aria-label="검색어 지우기"
            onClick={(e) => {
              e.stopPropagation();
              setText("");
              setCursor(-1);
              inputRef.current?.focus();
            }}
          >
            ✕
          </button>
        )}
        <button type="submit" className={styles.go}>찾기</button>
      </div>

      {open && (
        <div id={listId} role="listbox" className={styles.panel} onMouseDown={(e) => e.preventDefault()}>
          <div className={styles.hint}>
            <span><kbd>↑</kbd><kbd>↓</kbd> 이동</span>
            <span><kbd>Enter</kbd> 검색</span>
          </div>

          {!q && (
            <>
              <div className={styles.sectionHead}>
                <span className={styles.sectionTitle}>최근 검색</span>
                {history.length > 0 && (
                  <button type="button" className={styles.textBtn} onClick={clearSearches}>
                    전체 삭제
                  </button>
                )}
              </div>
              {history.length === 0 && <p className={styles.empty}>검색한 기록이 여기에 남아요.</p>}
              {history.map((term, i) => (
                <div key={term} role="option" aria-selected={cursor === i} className={cursor === i ? `${styles.row} ${styles.rowOn}` : styles.row}>
                  <button type="button" className={styles.rowMain} onClick={() => runSearch(term)} onMouseEnter={() => setCursor(i)}>
                    <span aria-hidden="true" className={styles.clock}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                    </span>
                    <span className={styles.term}>{term}</span>
                  </button>
                  <button type="button" className={styles.remove} aria-label={`‘${term}’ 검색 기록 지우기`} onClick={() => removeSearch(term)}>
                    ✕
                  </button>
                </div>
              ))}
            </>
          )}

          {q && (
            <>
              {results.length === 0 && <p className={styles.empty}>‘{q}’에 맞는 덱이 없어요. Enter를 누르면 전체 결과 화면에서 볼 수 있어요.</p>}
              {results.map((item, i) => (
                <div key={item.deck.id} role="option" aria-selected={cursor === i} className={cursor === i ? `${styles.row} ${styles.rowOn}` : styles.row}>
                  <button type="button" className={styles.rowMain} onClick={() => openDeck(item.deck.id)} onMouseEnter={() => setCursor(i)}>
                    <span className={styles.thumb} style={{ background: coverBackground(item.deck.coverUrl, item.coverVideoId) }} />
                    <span className={styles.deckText}>
                      <span className={styles.deckTitle}>{item.deck.title}</span>
                      <span className={styles.deckMeta}>
                        <Avatar name={item.owner?.name ?? ""} src={item.owner?.avatar} size={16} /> {/* 만든 사람 사진 (12/6) */}
                        {item.owner?.name ?? "알 수 없음"} · 카드 {item.deck.cardCount}장
                      </span>
                    </span>
                  </button>
                </div>
              ))}
              {results.length > 0 && (
                <button type="button" className={styles.all} onClick={() => runSearch(text)}>
                  ‘{q}’ 전체 결과 보기
                </button>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}
