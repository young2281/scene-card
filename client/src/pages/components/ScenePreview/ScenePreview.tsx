// pages/components/ScenePreview/ScenePreview.tsx — 작은 썸네일 대신 모달에서 크게 재생 (12/7)
// 왜: 유튜브 규정 — 임베드 플레이어는 최소 200×200px, 플레이어 위를 덮는 버튼 금지
//   저장소 · 덱 상세 카드 줄의 썸네일(112×63)에서 축소 재생하던 걸 → ▶ 누르면 이 모달로 (약 370×208)
// 재생 · 실패 안내 · 다시 재생은 ScenePlayer(복습 화면과 같은 공용 플레이어)가 함 → 여기선 모달로 감싸기만
// 저장소(LibraryPage)와 덱 상세(DeckDetailView)가 같이 써서 pages/components
import { Modal } from "../../../components/Modal";
import { ScenePlayer } from "../../../components/ScenePlayer";
import { HighlightedText, type Phrase } from "../../../components/HighlightedText";
import styles from "./ScenePreview.module.css";

export type PreviewScene = { videoId: string; startSeconds: number; endSeconds: number; original: string; translation?: string; phrases?: Phrase[] };

export function ScenePreview({ scene, onClose }: { scene: PreviewScene; onClose: () => void }) {
  return (
    <Modal title="장면 재생" onClose={onClose}>
      <div className={styles.body}>
        {/* autoplay: ▶를 누른 직후에 열려서 브라우저가 소리 나는 재생을 허락함 · 끝나면 썸네일로 돌아와 다시 ▶ 가능 */}
        <ScenePlayer videoId={scene.videoId} start={scene.startSeconds} end={scene.endSeconds} autoplay chip={false} compact source /> {/* 12/8 source: 출처 링크 */}
        <p className={styles.en}>
          <HighlightedText text={scene.original} phrases={scene.phrases} /> {/* 12/7: 재생 화면에서도 형광펜 */}
        </p>
        {scene.translation && <p className={styles.ko}>{scene.translation}</p>}
      </div>
    </Modal>
  );
}
