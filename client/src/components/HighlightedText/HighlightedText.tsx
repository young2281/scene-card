// components/HighlightedText/HighlightedText.tsx — 문장 안 표현들을 형광펜으로 칠해서 보여 줌 (12/7)
// 데이터를 모름 → 공용 components. 카드 줄(CardRow) 등이 문장 + 칠한 표현 목록을 넘겨 줌
// 칠한 표현은 위치가 아니라 글자 그대로 저장돼 있음 → 여기서 문장에서 다시 찾아 칠함 (대소문자 무시, occurrence번째)
//   못 찾은 표현(문장을 고쳐서 없어진 것)은 그냥 안 칠함
// 모양: 익스텐션과 같은 진한 노랑 · 글자 아래 70% · 양 끝 사선 (형광펜 단면)
import { Fragment } from "react";
import styles from "./HighlightedText.module.css";

export type Phrase = { text: string; occurrence: number };

// 문장에서 표현들의 자리 → [[시작, 끝), …] (겹치면 앞 것만)
export function findPhraseRanges(text: string, phrases: Phrase[]): [number, number][] {
  const lower = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const p of phrases) {
    const needle = p.text.toLowerCase();
    if (!needle) continue;
    let at = -1;
    for (let i = 0; i <= p.occurrence; i++) {
      at = lower.indexOf(needle, at < 0 ? 0 : at + needle.length);
      if (at < 0) break;
    }
    if (at >= 0) ranges.push([at, at + needle.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  return ranges.filter((r, i) => i === 0 || r[0] >= ranges[i - 1][1]);
}

export function HighlightedText({ text, phrases }: { text: string; phrases?: Phrase[] }) {
  if (!phrases?.length) return <>{text}</>; // 칠한 게 없으면 그냥 글 (대부분의 카드)
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const [a, b] of findPhraseRanges(text, phrases)) {
    parts.push(<Fragment key={`t${a}`}>{text.slice(at, a)}</Fragment>, <mark key={`m${a}`} className={styles.mark}>{text.slice(a, b)}</mark>);
    at = b;
  }
  parts.push(<Fragment key="end">{text.slice(at)}</Fragment>);
  return <>{parts}</>;
}
