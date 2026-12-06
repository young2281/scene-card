// pages/WordsPage/WordsPage.tsx — /words 단어장 (12/7)
// 익스텐션에서 🖍로 칠한 표현이 최근순으로 모임: 표현 · 문장 속 뜻 · 원래 문장(형광펜) · ▶ 장면 재생
// 뜻: "필요할 때 한꺼번에" (12/7 결정) — 들어왔을 때 뜻 빈 표현이 있으면 40개씩 묶어 AI 한 번 → 받은 뜻만 캐시에 바로 넣음
// 여러 기능을 엮음: phrases(단어장) · cards(빼면 카드 문장 형광펜도 갱신) · 장면 재생 모달(ScenePreview)
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { HighlightedText } from "../../components/HighlightedText";
import { Loading } from "../../components/Loading";
import { cardKeys } from "../../features/cards/queryKeys";
import { useDeletePhrase, useFillMeanings, useUpdatePhrase } from "../../features/phrases/hooks/usePhraseMutations";
import { usePhrases } from "../../features/phrases/hooks/usePhrases";
import type { WordItem } from "../../features/phrases/types";
import { ScenePreview, type PreviewScene } from "../components/ScenePreview";
import styles from "./WordsPage.module.css";

const BATCH = 40; // 서버 MAX_BATCH와 같게

export function WordsPage() {
  const qc = useQueryClient();
  const words = usePhrases();
  const fill = useFillMeanings();
  const update = useUpdatePhrase();
  const remove = useDeletePhrase();
  const asked = useRef(new Set<number>()); // 이미 뜻을 물어본 id (AI가 빈 뜻을 줘도 이번 방문엔 다시 안 물어봄)
  const [preview, setPreview] = useState<PreviewScene | null>(null);
  const [editing, setEditing] = useState<{ id: number; value: string } | null>(null);

  // 뜻 빈 표현이 있으면 40개씩 한꺼번에 (한 묶음이 끝나면 다음 묶음)
  useEffect(() => {
    if (!words.data || fill.isPending) return;
    const ids = words.data.filter((w) => !w.meaning && !asked.current.has(w.id)).slice(0, BATCH).map((w) => w.id);
    if (!ids.length) return;
    ids.forEach((id) => asked.current.add(id));
    fill.mutate(ids);
  }, [words.data, fill]);

  function saveMeaning(w: WordItem) {
    const value = editing?.value.trim() ?? "";
    setEditing(null);
    if (value !== w.meaning) update.mutate({ id: w.id, meaning: value });
  }

  if (words.isPending) return <Loading label="단어장을 불러오는 중…" />;
  if (words.isError)
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>단어장</h1>
        <p className={styles.empty}>
          단어장을 불러오지 못했어요 · {words.error.message}{" "}
          <button type="button" className={styles.linkBtn} onClick={() => void words.refetch()}>
            다시 시도
          </button>
        </p>
      </div>
    );

  const list = words.data;
  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>단어장</h1>
        <span className={styles.count}>{list.length}개</span>
        {fill.isPending && <span className={styles.status}>뜻 만드는 중…</span>}
        {fill.isError && <span className={styles.status}>뜻을 만들지 못했어요 · {fill.error.message}</span>}
      </div>
      <p className={styles.sub}>익스텐션에서 🖍로 칠한 표현이 모여요 · 뜻은 그 문장 속 뜻이에요 (AI, 눌러서 고칠 수 있어요)</p>

      {list.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>아직 칠한 표현이 없어요</p>
          <p className={styles.sub}>유튜브에서 카드를 다듬을 때 🖍 형광펜으로 모르는 표현을 칠해 보세요</p>
          <Link to="/extension" className={styles.linkBtn}>
            익스텐션 설치 방법 보기
          </Link>
        </div>
      ) : (
        <ul className={styles.list}>
          {list.map((w) => (
            <li key={w.id} className={styles.row}>
              <div className={styles.main}>
                <div className={styles.top}>
                  <span className={styles.phrase}>{w.text}</span>
                  {editing?.id === w.id ? (
                    <input
                      className={styles.meaningInput}
                      autoFocus
                      maxLength={100}
                      value={editing.value}
                      aria-label={`${w.text} 뜻`}
                      onChange={(e) => setEditing({ id: w.id, value: e.target.value })}
                      onBlur={() => saveMeaning(w)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveMeaning(w);
                        if (e.key === "Escape") setEditing(null);
                      }}
                    />
                  ) : (
                    <button type="button" className={styles.meaning} onClick={() => setEditing({ id: w.id, value: w.meaning })} title="눌러서 뜻 고치기">
                      {w.meaning || (asked.current.has(w.id) && !fill.isPending ? "뜻 없음 · 눌러서 적기" : "뜻 만드는 중…")}
                    </button>
                  )}
                </div>
                {w.card && (
                  <p className={styles.sentence}>
                    <HighlightedText text={w.card.original} phrases={[{ text: w.text, occurrence: w.occurrence }]} />
                  </p>
                )}
              </div>
              <div className={styles.actions}>
                {w.card && (
                  <button
                    type="button"
                    className={styles.round}
                    aria-label={`장면 재생 · ${w.text}`}
                    title="이 장면 재생"
                    onClick={() => setPreview({ ...w.card!, phrases: [{ text: w.text, occurrence: w.occurrence }] })}
                  >
                    ▶
                  </button>
                )}
                <button
                  type="button"
                  className={styles.round}
                  aria-label={`단어장에서 빼기 · ${w.text}`}
                  title="단어장에서 빼기 (카드 문장의 형광펜도 지워져요)"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(w.id, { onSuccess: () => void qc.invalidateQueries({ queryKey: cardKeys.all }) })}
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {preview && <ScenePreview scene={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
