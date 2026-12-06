// pages/DeckPage/DeckPage.tsx — /decks/:deckId. 덱 화면은 저장소 화면 안에서 보여 줌 (왼쪽 목록이 그대로 남게)
// LibraryPage가 주소의 deckId를 보고 그 덱을 오른쪽에 띄움
import { LibraryPage } from "../LibraryPage/LibraryPage";

export function DeckPage() {
  return <LibraryPage />;
}
