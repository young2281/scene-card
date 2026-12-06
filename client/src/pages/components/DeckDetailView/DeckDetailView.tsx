// pages/components/DeckDetailView/DeckDetailView.tsx — 덱 상세 공용 화면 (12/6)
// 공유 덱(/browse/:id)과 내 덱(/my/decks/:id)이 "같은 화면"으로 보이게 화면 부분만 모음
// 데이터를 직접 받아오지 않음: 덱 · 카드 · 버튼은 쓰는 페이지가 넘겨 줌 (페이지가 기능 hook들을 조립)
//   pages/components에 두는 이유: decks(덱) · cards(CardRow)를 같이 쓰는 화면이라 한 기능(features) 안에 못 넣음
//     → 기능끼리 서로 import하지 않는 규칙을 지키려고, 여러 페이지가 같이 쓰는 "페이지 조각"으로 둠
// 이 안에서 하는 일: 카드 ▶ 재생(한 번에 한 장) · 재생 실패 안내
import { useEffect, useState, type ReactNode } from "react";
import { BackLink } from "../../../components/BackLink";
import { DeckHero } from "../../../components/DeckHero";
import { ThumbPlayer } from "../../../components/ThumbPlayer";
import { CardRow } from "../../../features/cards/components/CardRow/CardRow";
import { loadYouTubeApi, youtubeLink } from "../../../lib/youtube";
import styles from "./DeckDetailView.module.css";

// 화면에 필요한 카드 칸만 (공유 덱 카드엔 memo가 없고, 내 카드엔 있음)
export type DetailCard = {
  id: number;
  videoId: string;
  original: string;
  translation: string;
  startSeconds: number;
  endSeconds: number;
  memo?: string;
};

type Props = {
  back: { to: string; label: string }; // ‹ 돌아가기
  title: string;
  description?: string;
  coverUrl: string | null;
  byline: ReactNode; // 제목 아래 한 줄 (만든 사람 · 카드 수 · 저장 수 등 페이지마다 다름)
  actions: ReactNode; // 위쪽 버튼들 (학습하기 · 저장 · 내 저장소에서 열기)
  cards: DetailCard[];
  cardAction?: (card: DetailCard) => ReactNode; // 카드 오른쪽 버튼 (공유 덱: ＋/✓, 내 덱: 없음)
  children?: ReactNode; // 모달 · 토스트처럼 화면 위에 뜨는 것
};

export function DeckDetailView({ back, title, description, coverUrl, byline, actions, cards, cardAction, children }: Props) {
  const [playing, setPlaying] = useState<number | null>(null); // 지금 재생 중인 카드 id (한 번에 한 장)
  const [playError, setPlayError] = useState<{ id: number; message: string } | null>(null);

  // ▶를 누르는 순간 재생되게 YouTube 플레이어를 미리 불러 둠
  useEffect(() => {
    loadYouTubeApi().catch(() => {});
  }, []);

  return (
    <div className={styles.page}>
      <BackLink to={back.to} label={back.label} />

      <DeckHero coverUrl={coverUrl} coverVideoId={cards[0]?.videoId ?? null} title={title} meta={byline} description={description || undefined} actions={actions} />

      <section className={styles.cards}>
        {cards.length === 0 && <p className={styles.empty}>이 덱에는 아직 카드가 없어요.</p>}
        {cards.map((card) => (
          <CardRow
            key={card.id}
            card={{ ...card, memo: card.memo ?? "" }}
            media={
              playing === card.id ? (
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
                  title="이 장면 재생"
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
            action={cardAction?.(card)}
          />
        ))}
      </section>
      {children}
    </div>
  );
}

// 위쪽 버튼 모양 (노란 기본 · 흰 테두리) — 쓰는 페이지가 Link/button에 붙임
export const detailButton = { primary: styles.primary, outline: styles.outline };
