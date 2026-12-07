// content/resegment.js — 긴 자막 줄만 그 줄 안에서 1~2번 더 쪼개기 (12/7, 테스트용)
// 왜: 자동 자막은 한 줄이 길어서 읽기 피곤함 → 짧은 조각으로
// 방식: 줄 경계는 유튜브 그대로 두고, MAX_WORDS보다 긴 줄만 그 줄 안에서 자름
//   → 시각 추정 오차가 그 줄(보통 2~5초) 안으로 한정됨
// 자르는 자리: 문장 끝 > 쉼표 > 접속사 순으로 (12/7 강화, 아래 cutScore)
// 시각 추정: 줄 시작 ~ 끝(다음 줄 시작)을 "단어 무게" 비율로 나눔
//   무게 = 음절 수 (글자 수보다 말하는 길이에 가까움: "the" 1 · "serendipitous" 5)
//        + 쉼표 뒤 0.5 · 문장 끝(. ? !) 뒤 1 (말이 쉬는 자리)
// 끄려면 USE_RESEGMENT = false → 원래 줄 그대로
// sidebar.js보다 먼저 실리게 manifest content_scripts 순서에 넣음
const USE_RESEGMENT = true;
// const MAX_WORDS = 8; ← 12/7 주석: "8단어 넘으면 무조건 자르기" 대신 아래 규칙 (12단어까지도 읽을 만해서)
// const MAX_WORDS = 16; ← 12/7 주석: 16단어마다 계속 반으로 자르던 안전장치 → 아래 LONG_WORDS 한 번 자르기로
const MAX_WORDS = 16; // (주석 처리한 옛 코드에서만 씀)
// 12/7 (나영 결정): 트리거가 있을 때만 자르고, 그래도 이만큼 이상 긴 조각은 마지막에 딱 한 번만 자름
const LONG_WORDS = 32;
// const CONNECTORS = new Set(["and", "but", "so", "because", "then", "when", "if", "that", "which", "who", "or", "while"]);
// ↑ 12/7 주석: "that"은 지시어("love that song")일 때도 끊겨서 어색 → 뺌
const CONNECTORS = new Set(["and", "but", "so", "because", "then", "when", "if", "which", "who", "or", "while"]);
// 주어 대명사 (12/7, 경계 조정 ±3에서만 씀): 이 앞은 새 말이 시작되는 자리라 경계로 좋음
//   I · he · she · we · they만 (항상 주어 형태). you · it은 목적어로도 써서 뺌 ("thank you", "do it")
//   I'm · she's · we'll 같은 줄임말도 포함 (' 앞부분으로 비교)
const SUBJECTS = new Set(["i", "he", "she", "we", "they"]);
const isSubject = (w) => SUBJECTS.has(w.toLowerCase().replace(/[’']\w*$/, "").replace(/[^a-z]/g, ""));

// 영어 단어 음절 수 대충 세기 (사전 없이 규칙으로. 틀려도 ±1 정도 → 시각 추정용이라 충분)
//   모음 묶음(aeiouy 1~2개) 개수, 끝의 묵음 e · es · ed는 뺌. 숫자는 자릿수 (2015 → 4, 대략 "twenty fifteen")
function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return Math.max(1, word.replace(/\D/g, "").length); // 숫자만 있는 단어
  if (w.length <= 3) return 1;
  const core = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  return Math.max(1, (core.match(/[aeiouy]{1,2}/g) || []).length);
}

// 단어 하나를 말하는 데 드는 상대 길이 + 그 뒤에 쉬는 길이
const weight = (w) => syllables(w) + (/[.?!]["')\]]?$/.test(w) ? 1 : /[,;:]$/.test(w) ? 0.5 : 0);

// 초 → "6:24" (원래 줄 시각 표시와 같은 모양, 소수점 버림)
function fmtClock(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec - m * 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

// ── 어디서 자를지 (12/7 규칙 강화) ──
// 우선순위: ① 문장 끝(. ? !) 뒤 ② 쉼표 · 세미콜론 · 콜론 뒤 ③ 접속사 앞
//   같은 순위끼리는 가운데에 가까운 자리. 셋 다 없을 때만 가운데에서 그냥 자름
// 조각은 최소 MIN_PIECE 단어 (너무 짧은 조각 "Okay." 같은 건 안 만듦)
const MIN_PIECE = 3;
const SENTENCE_END = /[.?!]["')\]]?$/;
const CLAUSE_END = /[,;:]["')\]]?$/;

// k = "k번째 단어 앞에서 자름"의 점수 (0이면 자를 만한 자리 아님)
// 12/8: 이름만 cutScoreBase로 바꿈 (내용은 그대로) → 아래 새 cutScore가 7개 규칙을 앞뒤에 두르고 이걸 부름
function cutScoreBase(words, k) {
  if (SENTENCE_END.test(words[k - 1])) return 3;
  if (CLAUSE_END.test(words[k - 1])) return 2;
  // if (CONNECTORS.has(words[k].toLowerCase().replace(/[^a-z']/g, ""))) return 1; ← 12/8 주석: and 나열 예외 추가
  const w = norm(words[k]); // 소문자 · 글자만 ("And," → "and")
  if (CONNECTORS.has(w)) {
    // 12/8 (나영 결정): and의 앞앞 · 뒤뒤 칸에 and가 또 있으면 나열("A and B and C")이라 안 자름
    //   norm(undefined) = "" 라서 줄 맨 앞 · 맨 끝 근처여도 에러 없음
    if (w === "and" && (norm(words[k - 2]) === "and" || norm(words[k + 2]) === "and")) return 0;
    return 1;
  }
  if (DISCOURSE.has(norm(words[k]))) return 1; // 12/7: yes · okay · yeah 앞
  if (isQuestionStart(words, k)) return 1; // 12/7: "have you" 같은 두 단어 질문 시작 앞
  return 0;
}

// ── 12/7 트리거 추가 (나영 결정) ──
const norm = (w) => (w ?? "").toLowerCase().replace(/[^a-z']/g, "");
// 추임새 · 대답: 이 앞에서 새 말이 시작됨. well은 "as well · very well" 때문에 뺌 (12/7)
const DISCOURSE = new Set(["yes", "okay", "yeah"]);
// 두 단어 질문 시작: 조동사 + 대명사 ("have you", "do you", "are we", "can i" …) → 그 앞에서 끊음
//   앞 단어가 아래 GUARD면 질문이 아니라 문장 중간이라 안 끊음 ("to have you here", "what do you", "I have you")
const Q_AUX = new Set(["have", "has", "do", "does", "did", "are", "is", "was", "were", "can", "could", "will", "would", "should", "shall"]);
const Q_PRON = new Set(["you", "we", "they", "i", "he", "she", "it"]);
// (12/7: "it"은 뺌 — "…about it | do you want"에서 질문 시작을 막았음)
const Q_GUARD = new Set(["to", "i", "you", "we", "they", "he", "she", "what", "how", "why", "where", "when", "who", "which", "will", "would", "can", "could", "should", "might", "must", "let", "make", "don't", "didn't", "and", "or", "that"]);
function isQuestionStart(words, k) {
  if (!Q_AUX.has(norm(words[k])) || !Q_PRON.has(norm(words[k + 1]))) return false;
  return !Q_GUARD.has(norm(words[k - 1]));
}

// ── 12/8 규칙 7개 (나영 결정 · eval/resegment-eval.mjs에서 영상 15개 F1 0.71 → 0.78) ──
// A  부사 so(so much · so funny) 앞은 안 자름
// N  쉼표 뒤는 자를 자리로 안 봄 (쉼표 다음 접속사 · 추임새 · 질문은 원래대로)
// I  or는 뒤에 주어 · 질문(are you …)이 올 때만 자름 ("five or ten" · "contacts or glasses" 안 자름)
// H  wh-질문(what · how · why · where · are/is there) 앞에서 자르고, 바로 뒤 "do you"에선 다시 안 자름
// P  please · thank you · let's 앞에서 자름 ("could you please"는 안 자름)
// E  oh 앞에서 자름
// D2 문장 부호가 하나도 없는 줄(자동 자막)에서 주어(I'm · we · they …) 앞에서 자름
const SO_ADJ = new Set(["much", "many", "funny", "crazy", "amazing", "beautiful", "good", "bad", "happy", "sad", "sorry", "glad", "proud", "excited", "important", "hard", "easy", "cool", "nice", "weird", "tired", "long", "far", "fast", "big", "small", "grateful", "great"]);
const CLAUSE_START = new Set(["i", "i'm", "i've", "i'll", "i'd", "you", "you're", "you've", "he", "he's", "she", "she's", "we", "we're", "we've", "they", "they're", "it", "it's", "there", "there's", "that's", "then", "now", "this"]);
const SUBJ_IN = new Set(["i", "i'm", "i've", "i'll", "i'd", "we", "we're", "they", "they're", "he", "she", "it's", "you're", "there's", "that's"]);
// 이 앞이면 문장 중간이라 주어 앞에서 안 자름 ("I think we", "to they")
const PREV_GUARD = new Set(["to", "that", "what", "how", "why", "where", "when", "who", "which", "if", "because", "and", "but", "so", "or", "than", "as", "like", "think", "know", "mean", "guess", "said", "say", "believe", "hope", "wish", "um", "uh", "i", "cuz"]);
const WH = new Set(["what", "how", "why", "where"]);
// 이 앞이면 wh가 문장 중간 ("I know what", "that's how", "tell me why")
const WH_GUARD = new Set([...PREV_GUARD, "know", "tell", "see", "wonder", "ask", "about", "of", "is", "was", "that's", "matter", "idea", "show", "explain", "figure", "out", "on", "for", "at", "with", "from", "by", "exactly", "sure", "care", "decide", "understand", "remember", "forget", "learn", "me", "you", "us", "them", "him", "her", "it"]);
// 이 앞이면 please · thank you가 문장 중간 ("could you please", "I want to thank you")
const P_GUARD = new Set([...PREV_GUARD, "you", "please", "can", "could", "would", "will", "want", "just", "yes", "okay", "and"]);

function cutScore(words, k) {
  const w = norm(words[k]), next = norm(words[k + 1]), prev = norm(words[k - 1]);
  if (norm(words[k]) === "or" && !CLAUSE_START.has(next) && !Q_AUX.has(next)) return 0; // I
  if (w === "please" || w === "let's" || (w === "thank" && next === "you")) {
    if (!P_GUARD.has(prev)) return 1; // P
  }
  if ([1, 2, 3].some((d) => WH.has(norm(words[k - d]))) && Q_AUX.has(w) && Q_PRON.has(next)) return 0; // H: "how long | do you" 안 자름
  if (WH.has(w) && !WH_GUARD.has(prev)) return 1; // H
  if ((w === "are" || w === "is") && next === "there" && !WH_GUARD.has(prev)) return 1; // H: are there · is there
  if (w === "so" && SO_ADJ.has(next)) return 0; // A
  let ws = words;
  if (/,["')\]]?$/.test(words[k - 1] ?? "")) {
    // N: 쉼표만 지운 복사본으로 점수 (그래서 "쉼표 뒤"라는 이유만으론 안 자르고, 접속사 · 추임새 · 질문이면 자름)
    ws = words.slice();
    ws[k - 1] = ws[k - 1].replace(/,(["')\]]?)$/, "$1");
  }
  const s = cutScoreBase(ws, k);
  if (s) return s;
  if (w === "oh") return 1; // E
  const noPunct = !words.some((x) => /[.?!,;:]/.test(x)); // 이 줄에 문장 부호가 하나도 없음
  if (noPunct && SUBJ_IN.has(w) && !PREV_GUARD.has(prev)) return 1; // D2
  return 0;
}

// 12/7 규칙 (나영 결정): 길이로 자르지 않고, 자를 자리(. ? ! , ; : 뒤 · 접속사 앞)가 있으면 무조건 자름
//   단, 양쪽 조각이 최소 MIN_PIECE(3) 단어일 때만 → "Okay." 같은 한 단어 조각은 안 생김
//   앞에서부터 차례로 (가장 이른 자리부터) 자름
// 이전(주석): 8단어 넘는 줄만 가장 좋은 자리 하나씩 골라 둘로 나누던 splitRange
function splitByMarks(words) {
  const n = words.length;
  const cuts = [];
  let last = 0;
  for (let k = MIN_PIECE; k <= n - MIN_PIECE; k++) {
    if (k - last >= MIN_PIECE && cutScore(words, k) > 0) {
      cuts.push(k);
      last = k;
    }
  }
  const bounds = [0, ...cuts, n];
  const ranges = bounds.slice(0, -1).map((from, i) => [from, bounds[i + 1]]);
  // 12/7: 트리거로 자르고도 LONG_WORDS 이상이면 딱 한 번만 더 자름 (이전: 16단어마다 계속 반으로 = halveLong)
  return ranges.flatMap(([from, to]) => cutLongOnce(words, from, to));
}
// 가운데 ±4단어 안에서 주어(I · he · she · we · they) 앞을 먼저 찾고, 없으면 정확히 가운데
function cutLongOnce(words, from, to) {
  if (to - from < LONG_WORDS) return [[from, to]];
  const mid = Math.round((from + to) / 2);
  let cut = mid;
  for (let d = 0; d <= 4; d++) {
    const k = [mid - d, mid + d].find((x) => x - from >= MIN_PIECE && to - x >= MIN_PIECE && isSubject(words[x]));
    if (k !== undefined) {
      cut = k;
      break;
    }
  }
  return [[from, cut], [cut, to]];
}
// 12/7 이전 안전장치 (주석): 16단어마다 계속 가운데에서 반으로
// function halveLong(from, to) {
//   if (to - from <= MAX_WORDS) return [[from, to]];
//   const mid = Math.round((from + to) / 2);
//   return [...halveLong(from, mid), ...halveLong(mid, to)];
// }

// ── 12/7 이전 방식 (주석 처리) ──
// // words[from, to)를 조각 범위 목록으로: 길면 가장 좋은 자리에서 둘로 나누고 양쪽을 다시 같은 방식으로
// function splitRange(words, from, to) {
//   const n = to - from;
//   const lo = from + MIN_PIECE; // 양쪽 조각이 최소 MIN_PIECE 단어가 되는 범위
//   const hi = to - MIN_PIECE;
//   if (lo > hi) return [[from, to]]; // 더 못 나눔
//   const mid = from + n / 2;
//   let best = -1;
//   let bestScore = 0;
//   for (let k = lo; k <= hi; k++) {
//     const sc = cutScore(words, k);
//     if (sc > bestScore || (sc === bestScore && sc > 0 && Math.abs(k - mid) < Math.abs(best - mid))) {
//       best = k;
//       bestScore = sc;
//     }
//   }
//   // 짧은 줄(MAX_WORDS 이하)은 문장 끝이 있을 때만 자름 ("Okay. So no contacts. No glasses." → 문장마다)
//   if (n <= MAX_WORDS && bestScore < 3) return [[from, to]];
//   if (best < 0) best = Math.round(mid); // 자를 만한 자리가 없으면 가운데
//   return [...splitRange(words, from, best), ...splitRange(words, best, to)];
// }

// ── 12/7 경계 조정 버전 ──
// ① 줄마다 단어별 시각을 한 번 추정 (음절 무게) → ② 유튜브 줄 경계를 ±BOUNDARY_RANGE 단어 안에서 더 좋은 자리로 옮김
// → ③ 줄 안에서 자를 자리마다 자름. 단어를 옮길 때 시각도 같이 들고 가서 다시 계산할 필요 없음
const BOUNDARY_RANGE = 3; // 경계 앞뒤 몇 단어까지 볼지 (나영 제안: ±3)

// 평가용 (12/7): true면 콘솔에 "원래 줄 · 경계 옮김 · 조각 · 음절 · 추정 시작/끝" 표 (앞 80조각)
//   유튜브 탭 개발자 도구 콘솔에서 보고, 구간 듣기로 실제 소리와 비교. 배포할 땐 false
const DEBUG_RESEGMENT = false; // 12/7 배포: 평가 표 끔 (평가할 때만 true)
const debugRows = [];

// ① 줄 → [{ w: 단어, t: 추정 시작 시각 }] (줄 시작~끝을 음절 무게 비율로 나눔)
function toTimedWords(seg) {
  const words = seg.text.split(/\s+/).filter(Boolean);
  const total = words.reduce((n, w) => n + weight(w), 0) || 1;
  let acc = 0;
  return words.map((w) => {
    const t = seg.start + (seg.end - seg.start) * (acc / total);
    acc += weight(w);
    return { w, t };
  });
}

// 경계가 이미 좋은 자리인지: 앞 줄이 문장 부호로 끝나거나, 다음 줄이 접속사 · 주어(I · he · she · we · they)로 시작
function goodBoundary(a, b) {
  const last = a[a.length - 1]?.w ?? "";
  const first = (b[0]?.w ?? "").toLowerCase().replace(/[^a-z']/g, "");
  // return SENTENCE_END.test(last) || CLAUSE_END.test(last) || CONNECTORS.has(first) || isSubject(b[0]?.w ?? "");
  // ↑ 12/7 주석: 추임새 · 두 단어 질문도 좋은 경계인데 빠져 있었음 → 줄 안에서 자르는 기준(cutScore)과 같은 걸로
  const joined = [...a.slice(-1), ...b.slice(0, 2)].map((x) => x.w); // 경계 앞 1단어 + 뒤 2단어면 판단 가능
  return cutScore(joined, 1) > 0 || isSubject(b[0]?.w ?? "");
}

// ② 경계 옮기기. shift < 0: 앞 줄 꼬리 |shift|단어 → 다음 줄로 / shift > 0: 다음 줄 머리 shift단어 → 앞 줄로
//   후보 점수는 cutScore (문장 끝 3 > 쉼표류 2 > 접속사 1) > 주어 대명사 앞 0.5 (12/7), 같으면 덜 옮기는 쪽. 옮긴 뒤 양쪽이 MIN_PIECE 이상일 때만
//   돌려주는 값 = 실제로 옮긴 shift (0 = 안 옮김)
function moveBoundary(a, b) {
  if (!a.length || !b.length || goodBoundary(a, b)) return 0;
  const joined = [...a, ...b].map((x) => x.w);
  let best = null;
  for (let shift = -BOUNDARY_RANGE; shift <= BOUNDARY_RANGE; shift++) {
    if (shift === 0) continue;
    if (a.length + shift < MIN_PIECE || b.length - shift < MIN_PIECE) continue;
    // 12/7: 경계 조정에서만 주어 대명사 앞도 후보 (점수 0.5 = 접속사보다 낮음)
    const score = cutScore(joined, a.length + shift) || (isSubject(joined[a.length + shift]) ? 0.5 : 0);
    if (!score) continue;
    if (!best || score > best.score || (score === best.score && Math.abs(shift) < Math.abs(best.shift))) best = { score, shift };
  }
  if (!best) return 0;
  if (best.shift < 0) b.unshift(...a.splice(a.length + best.shift));
  else a.push(...b.splice(0, best.shift));
  return best.shift;
}

function resegment(segs) {
  if (!USE_RESEGMENT) return segs;
  if (DEBUG_RESEGMENT) console.time("[SceneCard] resegment"); // 걸리는 시간 (평가할 때만)
  const lines = segs.map(toTimedWords); // ①
  const shifts = new Array(segs.length).fill(0); // 줄 i 끝 경계를 몇 단어 옮겼는지 (평가 표용)
  for (let i = 0; i + 1 < lines.length; i++) shifts[i] = moveBoundary(lines[i], lines[i + 1]); // ②

  // 다음 줄의 첫 단어 시각 (조각 끝 시각에 씀). 비어 있으면 그 줄 원래 끝
  const nextStart = (i) => {
    for (let j = i + 1; j < lines.length; j++) if (lines[j].length) return lines[j][0].t;
    return segs[segs.length - 1].end;
  };
  const out = [];
  lines.forEach((words, i) => {
    if (!words.length) return; // 단어를 다 옮겨서 빈 줄 (MIN_PIECE 때문에 거의 안 생김)
    const ranges = splitByMarks(words.map((x) => x.w)); // ③
    ranges.forEach(([from, to], r) => {
      const start = words[from].t;
      const end = r + 1 < ranges.length ? words[to].t : nextStart(i);
      const text = words.slice(from, to).map((x) => x.w).join(" ");
      out.push({ ...segs[i], start, end, text, time: fmtClock(start) });
      if (DEBUG_RESEGMENT)
        debugRows.push({
          원래줄: segs[i].time,
          경계옮김: r === ranges.length - 1 && shifts[i] ? (shifts[i] > 0 ? `+${shifts[i]}` : String(shifts[i])) : "",
          조각: text,
          음절: words.slice(from, to).reduce((n, x) => n + syllables(x.w), 0),
          시작: start.toFixed(1),
          끝: end.toFixed(1),
        });
    });
  });
  if (DEBUG_RESEGMENT) console.timeEnd("[SceneCard] resegment");
  if (DEBUG_RESEGMENT) console.info(`[SceneCard] 자막 ${segs.length}줄 → ${out.length}조각 · 경계 옮김 ${shifts.filter(Boolean).length}번`);
  if (DEBUG_RESEGMENT && debugRows.length) {
    console.table(debugRows.slice(0, 80)); // 앞 80조각만 (너무 길지 않게)
    debugRows.length = 0;
  }
  return out;
}

// ── 12/7 경계 조정 전 버전 (주석 처리): 줄마다 따로 시각 계산 + 줄 안에서만 자름 ──
// // 한 줄 → 조각 여러 개 (자를 자리가 없으면 그대로 1개)
// function splitLine(seg) {
//   const words = seg.text.split(/\s+/).filter(Boolean);
//   const ranges = splitByMarks(words); // 12/7: 자를 자리마다 (이전: splitRange)
//   if (ranges.length === 1) return [seg];
//   // 무게 누적 → 각 조각 시작 시각
//   const acc = [0];
//   words.forEach((w, i) => acc.push(acc[i] + weight(w)));
//   const total = acc[words.length] || 1;
//   const timeAt = (idx) => seg.start + (seg.end - seg.start) * (acc[idx] / total);
//   const pieces = ranges.map(([from, to], i) => {
//     const start = timeAt(from);
//     const end = i + 1 < ranges.length ? timeAt(to) : seg.end;
//     return { ...seg, start, end, text: words.slice(from, to).join(" "), time: fmtClock(start) };
//   });
//   if (DEBUG_RESEGMENT) debugRows.push(...pieces.map((p) => ({ 원래줄: seg.time, 조각: p.text, 음절: p.text.split(" ").reduce((n, w) => n + syllables(w), 0), 시작: p.start.toFixed(1), 끝: p.end.toFixed(1) })));
//   return pieces;
// }
//
// // 평가용 (12/7): true면 콘솔에 "원래 줄 → 조각 · 음절 수 · 추정 시작/끝" 표를 찍음
// //   유튜브 탭 개발자 도구 콘솔에서 보고, 구간 듣기로 실제 소리와 비교
// const DEBUG_RESEGMENT = true;
// const debugRows = [];
//
// function resegment(segs) {
//   if (!USE_RESEGMENT) return segs;
//   if (DEBUG_RESEGMENT) console.time("[SceneCard] resegment"); // 걸리는 시간 (평가할 때만)
//   const out = segs.flatMap(splitLine);
//   if (DEBUG_RESEGMENT) console.timeEnd("[SceneCard] resegment");
//   console.info(`[SceneCard] 자막 ${segs.length}줄 → ${out.length}조각`);
//   if (DEBUG_RESEGMENT && debugRows.length) {
//     console.table(debugRows.splice(0, 80)); // 앞 80조각만 (너무 길지 않게)
//     debugRows.length = 0;
//   }
//   return out;
// }
