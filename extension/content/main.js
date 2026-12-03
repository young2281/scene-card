// content 시작점: 팝업의 추출 요청을 받아 사이드바를 띄움 (마지막 순서라 앞 파일 함수를 다 씀)

// 자막 패널 열기 → (실패하면 안내 후 최대 2분 대기) → 자막 읽기 → 사이드바
async function run() {
  // 자동으로 못 열면 직접 열어 달라고 안내
  if (!segmentsInDom() && !(await openTranscript())) {
    renderMessage(
      "Transcript를 열어주세요",
      "유튜브 영상 아래 ‘...더보기’ → ‘스크립트 표시(Show transcript)’를 눌러 transcript를 열어주세요. 열리면 자동으로 문장을 가져옵니다."
    );
    const appeared = await waitFor(() => segmentsInDom(), 120000, 400);
    if (!appeared) {
      renderMessage("시간 초과", "transcript가 열리지 않았어요. 스크립트를 연 뒤 툴바의 SceneCard 아이콘 → ‘📝 문장 추출’을 다시 눌러주세요.");
      return;
    }
  }
  // 줄이 채워질 때까지 잠깐 대기
  await waitFor(() => scrapeSegments().length > 0, 3000);
  renderSidebar(scrapeSegments());
}

// popup.js의 EXTRACT_TRANSCRIPT 받기
// 답을 안 하면 팝업에 에러가 가서, "받음"을 바로 답함
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== MSG.EXTRACT_TRANSCRIPT) return;
  sendResponse({ ok: true }); // 추출은 오래 걸려서 먼저 답함
  // 추출 실패는 팝업이 아니라 사이드바에 보여 줌 (팝업은 이미 닫힘)
  run().catch((err) => {
    console.warn("[SceneCard] 추출 실패:", err);
    renderMessage("문장을 가져오지 못했어요", "유튜브 탭을 새로고침(F5)한 뒤 다시 추출해 주세요.");
  });
});

// 영상이 바뀌면 사이드바를 안내로 바꿈 (SPA라 이전 영상 id로 저장되는 걸 막음)
// yt-navigate-finish = 유튜브 화면 이동이 끝날 때 오는 이벤트 (공식 문서 없음)
// 크롬에서 동작 확인함
let lastVideoId = getVideoId();
document.addEventListener("yt-navigate-finish", () => {
  const now = getVideoId();
  if (now === lastVideoId) return; // 같은 영상이면 그대로
  lastVideoId = now;
  if (!document.getElementById("sc-sidebar")) return; // 사이드바 없으면 끝
  if (!now) {
    // 홈 등 영상 아닌 화면 → 닫기
    teardown();
    stopResize();
    document.getElementById("sc-sidebar").remove();
    return;
  }
  // 다른 영상 → 안내 창으로 교체
  renderMessage("영상이 바뀌었어요", "툴바의 SceneCard 아이콘 → ‘📝 문장 추출’을 다시 눌러 주세요.");
});
