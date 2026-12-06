// pages/SharedStudyPage/SharedStudyPage.tsx — /browse/:deckId/study 공유 덱 미리 학습 (로그인 없이도 됨)
// 덱 카드 전부를 복습 화면과 똑같이 넘겨 봄. 남의 카드라 평가는 저장 안 함 → 저장하면 내 복사본에서 기록됨
import { useParams } from "react-router";
import { Loading } from "../../components/Loading";
import { usePublicDeck } from "../../features/decks/hooks/useDecks";
import { Session, type Item } from "../ReviewPage/ReviewPage";

export function SharedStudyPage() {
  const { deckId = "" } = useParams();
  const q = usePublicDeck(deckId);
  const backTo = `/browse/${deckId}`;
  if (q.isPending) return <Loading label="덱 카드를 불러오는 중…" />;
  if (q.isError || !q.data.cards.length) return <Loading label={q.isError ? q.error.message : "이 덱에는 카드가 없어요"} />;
  // 공유 덱 카드 → 복습 화면 한 장 모양 (메모 · 복습 상태 없음)
  const items: Item[] = q.data.cards.map((c) => ({ ...c, memo: "", lastRating: null }));
  return <Session items={items} deckMode backTo={backTo} backLabel="덱으로 돌아가기" preview />;
}
