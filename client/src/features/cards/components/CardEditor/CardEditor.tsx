// features/cards/components/CardEditor/CardEditor.tsx — 카드 수정 폼 (문장 · 해석 · 메모 · 장면 구간)
// 모달 틀은 공용 components/Modal, 이 파일은 그 안에 들어갈 폼만. 저장소 · 복습 화면이 같이 씀
// 구간 조절은 확장 "카드 다듬기"와 같은 방식: 시작 · 끝 [−][＋] (간격 고르기) → 바뀐 곳 2초를 바로 들려줌
// 흐름: 저장 → useUpdateCard로 서버에 보냄 → 성공하면 onDone(고친 카드) / 실패하면 에러 문구
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Card } from "../../types";
import { useUpdateCard } from "../../hooks/useUpdateCard";
import { useSentenceTranslation } from "../../hooks/useSentenceTranslation";
import { useAiTranslation } from "../../hooks/useAiTranslation";
import { ScenePlayer } from "../../../../components/ScenePlayer";
import { formatClock, parseClock } from "../../../../lib/time";
import styles from "./CardEditor.module.css";

type Props = { card: Card; onDone: (updated: Card) => void }; // onDone: 저장 성공 → 서버가 돌려준 고친 카드

const STEP_KEY = "sc-nudge-step"; // 확장과 같은 이름 (고른 간격을 기억)
const STEPS = [0.5, 1, 2, 3, 5];
const LISTEN_SEC = 2; // 조절한 뒤 들려줄 길이
const round1 = (v: number) => Math.round(v * 10) / 10; // 0.1초 단위

function savedStep() {
  try {
    const v = parseFloat(localStorage.getItem(STEP_KEY) ?? "");
    return STEPS.includes(v) ? v : 1;
  } catch {
    return 1;
  }
}

export function CardEditor({ card, onDone }: Props) {
  const update = useUpdateCard();
  const start0 = { original: card.original, translation: card.translation, memo: card.memo, s: formatClock(card.startSeconds), e: formatClock(card.endSeconds) };
  const [draft, setDraft] = useState(start0); // 입력 칸 값 (시간은 "0:56.5" 글자 그대로)
  const [step, setStep] = useState(savedStep); // [−][＋] 한 번에 움직이는 초
  const [snippet, setSnippet] = useState<{ from: number; to: number; n: number } | null>(null); // 조절 후 들려줄 2초

  const s = parseClock(draft.s);
  const e = parseClock(draft.e);
  const timeOk = s !== null && e !== null && e > s; // 형식이 맞고 끝이 시작보다 뒤

  // ── 영어를 고치면 다시 번역 (1초 멈추면 · 칸을 떠나면 바로). 기다리는 동안 해석 칸 "번역 중…" · 저장 막음
  const { translated, waiting, flush } = useSentenceTranslation(draft.original, { en: card.original, ko: card.translation });
  // 새 번역이 오면 해석 칸을 채움. 번역 값이 바뀐 그 순간 한 번만 → 그 뒤 손으로 고친 해석은 안 덮음
  // (effect 대신 렌더 중에 이전 값과 비교: React 문서의 "prop이 바뀌면 state 조정" 방식)
  const [shownTranslated, setShownTranslated] = useState(translated);
  if (translated !== shownTranslated) {
    setShownTranslated(translated);
    if (translated !== undefined) setDraft((d) => ({ ...d, translation: translated }));
  }

  // ── "AI로 다시 해석": 구글 해석이 엉뚱할 때만 누름 → 결과로 해석 칸을 바꿈 (손으로 다시 고칠 수 있음)
  const ai = useAiTranslation();
  function askAi() {
    const text = draft.original.trim();
    if (!text || waiting || ai.isPending) return; // 빈 문장 · 구글 번역 기다리는 중 · 이미 묻는 중이면 안 함
    ai.mutate(text, { onSuccess: (t) => setDraft((d) => ({ ...d, translation: t })) });
  }

  // 시간 칸을 직접 고치면: 입력을 멈추고 0.7초 뒤 새 구간 전체를 바로 들려줌 (치는 중엔 안 틂)
  const typed = useRef(false); // 이번 변경이 직접 입력인지 ([−][＋]는 자기가 2초를 틀어서 제외)
  useEffect(() => {
    if (!typed.current || !timeOk) return;
    const t = window.setTimeout(() => {
      typed.current = false;
      setSnippet((p) => ({ from: s, to: e, n: (p?.n ?? 0) + 1 }));
    }, 700);
    return () => window.clearTimeout(t);
  }, [draft.s, draft.e, timeOk, s, e]);

  // which: "s"(시작) | "e"(끝), dir: -1 | +1
  function nudge(which: "s" | "e", dir: -1 | 1) {
    if (!timeOk) return;
    if (which === "s") {
      const ns = round1(Math.min(e - 0.1, Math.max(0, s + dir * step))); // 0초 ~ 끝 직전까지만
      setDraft({ ...draft, s: formatClock(ns) });
      setSnippet({ from: ns, to: Math.min(ns + LISTEN_SEC, e), n: (snippet?.n ?? 0) + 1 }); // 새 시작점부터 2초
    } else {
      const ne = round1(Math.max(s + 0.1, e + dir * step)); // 시작 직후부터
      setDraft({ ...draft, e: formatClock(ne) });
      setSnippet({ from: Math.max(s, ne - LISTEN_SEC), to: ne, n: (snippet?.n ?? 0) + 1 }); // 새 끝 2초 전부터 끝까지
    }
  }

  function changeStep(v: number) {
    setStep(v);
    try {
      localStorage.setItem(STEP_KEY, String(v));
    } catch {
      /* 저장소를 못 쓰면 이번만 */
    }
  }

  function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (!timeOk || !draft.original.trim() || waiting) return; // 번역 기다리는 중엔 저장 안 함
    update.mutate(
      {
        id: card.id,
        patch: {
          original: draft.original.trim(),
          translation: draft.translation,
          memo: draft.memo,
          startSeconds: s,
          endSeconds: e,
        },
      },
      { onSuccess: onDone },
    );
  }

  const set = (k: keyof typeof draft) => (ev: { target: { value: string } }) => {
    setDraft({ ...draft, [k]: ev.target.value });
    if (k === "s" || k === "e") {
      typed.current = true; // 위 useEffect가 새 구간을 틀어 줌
      setSnippet(null); // 치는 동안엔 재생 중이던 미리 듣기를 멈춤
    }
  };

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      {/* 미리 듣기: 조절 직후엔 바뀐 곳 2초, 아니면 지금 구간 전체 */}
      {snippet ? (
        <ScenePlayer key={`snip-${snippet.n}`} videoId={card.videoId} start={snippet.from} end={snippet.to} compact chip={false} autoplay onEnd={() => setSnippet(null)} /> // 2초 끝나면 구간 전체 플레이어로 돌아감
      ) : (
        <ScenePlayer key={`${draft.s}-${draft.e}`} videoId={card.videoId} start={timeOk ? s : card.startSeconds} end={timeOk ? e : card.endSeconds} compact />
      )}

      <textarea className={styles.field} rows={2} value={draft.original} onChange={set("original")} onBlur={() => flush()} aria-label="영어 문장" />
      {/* 해석: 여러 줄 · 넘치면 칸 안에서 세로 스크롤 */}
      <textarea className={`${styles.field} ${styles.fieldKo}`} rows={2} value={waiting ? "" : draft.translation} readOnly={waiting} onChange={set("translation")} placeholder={waiting ? "번역 중…" : "해석"} aria-label="해석" />
      <div className={styles.aiRow}>
        {ai.isError && <span className={styles.aiError}>{ai.error.message}</span>}
        <button type="button" className={styles.aiBtn} onClick={askAi} aria-busy={ai.isPending}>
          {ai.isPending ? "AI 해석 중…" : "AI로 다시 해석"}
        </button>
      </div>
      <input className={`${styles.field} ${styles.fieldDash}`} maxLength={60} value={draft.memo} onChange={set("memo")} placeholder="메모" aria-label="메모" />

      <div className={styles.times}>
        <label className={`${styles.timeField} ${s === null || !timeOk ? styles.bad : ""}`}>
          <span>시작</span>
          <input inputMode="decimal" value={draft.s} onChange={set("s")} aria-label="시작 시간" />
        </label>
        <span className={styles.dash}>–</span>
        <label className={`${styles.timeField} ${e === null || !timeOk ? styles.bad : ""}`}>
          <span>끝</span>
          <input inputMode="decimal" value={draft.e} onChange={set("e")} aria-label="끝 시간" />
        </label>
      </div>
      {!timeOk && <p className={styles.error}>0:56.5처럼 입력해 주세요 · 끝이 시작보다 뒤여야 해요</p>}

      {/* 시작 · 끝 [−][＋] + 간격 */}
      <div className={styles.nudge}>
        <span>시작</span>
        <button type="button" className={styles.chip} onClick={() => nudge("s", -1)} aria-label="시작을 앞으로 (더 일찍)" title="시작을 앞으로 (더 일찍)">−</button>
        <button type="button" className={styles.chip} onClick={() => nudge("s", 1)} aria-label="시작을 뒤로 (더 늦게)" title="시작을 뒤로 (더 늦게)">＋</button>
        <i className={styles.sep} />
        <span>끝</span>
        <button type="button" className={styles.chip} onClick={() => nudge("e", -1)} aria-label="끝을 앞으로 (더 일찍)" title="끝을 앞으로 (더 일찍)">−</button>
        <button type="button" className={styles.chip} onClick={() => nudge("e", 1)} aria-label="끝을 뒤로 (더 늦게)" title="끝을 뒤로 (더 늦게)">＋</button>
        <span className={styles.grow} />
        <span>간격</span>
        <select className={styles.step} value={step} onChange={(ev) => changeStep(Number(ev.target.value))} aria-label="조절 간격" title="버튼 한 번에 움직이는 시간">
          {STEPS.map((v) => (
            <option key={v} value={v}>{v}초</option>
          ))}
        </select>
      </div>

      {update.isError && <p className={styles.error}>{update.error.message}</p>}
      <div className={styles.foot}>
        <button
          type="button"
          className={styles.reset}
          title="고친 내용을 처음 상태로 되돌려요"
          onClick={() => {
            setDraft(start0);
            flush(card.original); // 원래 문장으로 바로 (1초 안 기다림)
            setSnippet(null);
          }}
        >
          초기화
        </button>
        <button className={styles.submit} disabled={update.isPending || !timeOk || waiting}>
          {update.isPending ? "저장하는 중…" : waiting ? "번역 기다리는 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}
