// 유튜브 페이지에서 영상 id, 자막 읽기
// content = popup이 아니라 유튜브 탭 안에 주입되는 코드
// content 파일끼리는 실행 공간을 공유해서 sidebar.js, main.js가 여기 함수를 바로 부름

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fn()이 값을 줄 때까지 반복 확인, 시간 넘으면 null
async function waitFor(fn, timeout = 5000, interval = 150) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const v = fn();
    if (v) return v;
    await sleep(interval);
  }
  return null;
}

// 주소의 ?v= 에서 영상 id 꺼내기
// SPA 대응: 영상이 바뀌면 main.js가 사이드바를 안내 화면으로 바꿈
function getVideoId() {
  return new URLSearchParams(location.search).get("v") || "";
}

// "1:23:45" → 초
function parseTimeToSeconds(timeStr) {
  const parts = timeStr.split(":").map(Number);
  if (parts.some(Number.isNaN)) return null;
  return parts.reduce((acc, v) => acc * 60 + v, 0);
}

// 초 → "0:56.5"
function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.round((sec - m * 60) * 10) / 10;
  const whole = Math.floor(s);
  let out = `${m}:${whole < 10 ? "0" : ""}${whole}`;
  const dec = Math.round((s - whole) * 10);
  if (dec) out += `.${dec}`;
  return out;
}

// 입력한 "0:56.5" → 초 (소수 여러 자리도 받음), 형식 틀리면 null
function parseT(txt) {
  const m = /^\s*(?:(\d+):)?(\d{1,2}(?:\.\d+)?)\s*$/.exec(txt || "");
  if (!m) return null;
  const sec = (m[1] ? parseInt(m[1], 10) * 60 : 0) + parseFloat(m[2]);
  return Math.round(sec * 10) / 10; // 소수는 한 자리로 반올림 (56.25 → 56.3)
}

// 자막 패널이 열려 있는지 확인 (새 UI, 예전 UI 둘 다)
function segmentsInDom() {
  return document.querySelector(".ytwTranscriptSegmentViewModelHost, ytd-transcript-segment-renderer");
}

// 자막 패널 자동으로 열기: 더보기 → 스크립트 표시 클릭, 실패하면 false
// 크롬에서 동작 확인함
async function openTranscript() {
  if (segmentsInDom()) return true; // 이미 열려 있음
  // 1) 설명란 펼치기
  document.querySelector("ytd-watch-metadata #description #expand, ytd-text-inline-expander #expand")?.click();
  // 2) 스크립트 표시 버튼 누르기
  const btn = await waitFor(
    () => document.querySelector("ytd-video-description-transcript-section-renderer button"),
    3000
  );
  if (!btn) return false;
  btn.click();
  // 3) 자막 줄이 뜰 때까지 대기
  return !!(await waitFor(() => segmentsInDom(), 5000));
}

// 자막 줄 읽기 → [{ time, text }, …]
// 자막 전체 읽기: 크롬에서 확인함 (가상 스크롤 아님, 끝까지 읽힘)
function scrapeSegments() {
  // 새 UI (view-model)
  const newNodes = [...document.querySelectorAll(".ytwTranscriptSegmentViewModelHost")];
  if (newNodes.length) {
    return newNodes
      .map((el) => ({
        time: el.querySelector(".ytwTranscriptSegmentViewModelTimestamp")?.textContent.trim() || "",
        text: el.querySelector(".ytAttributedStringHost")?.textContent.trim() || "",
      }))
      .filter((s) => s.text);
  }
  // 예전 UI
  return [...document.querySelectorAll("ytd-transcript-segment-renderer")]
    .map((el) => ({
      time: el.querySelector(".segment-timestamp")?.textContent.trim() || "",
      text: el.querySelector(".segment-text")?.textContent.trim() || "",
    }))
    .filter((s) => s.text);
}
