// eval/resegment-eval.mjs — 자막 쪼개기 평가: 규칙이 자른 자리가 "정답 자르기"와 얼마나 맞나 (12/8)
// 테스트(통과/실패)가 아니라 점수(정밀도 · 재현율 · F1)를 봄. 규칙을 바꾸기 전후로 돌려서 점수가 오르면 좋은 변경
// 실행: cd ~/Desktop/SceneCard && node eval/resegment-eval.mjs
//       틀린 곳 보기: node eval/resegment-eval.mjs --diff=지금   (또는 --diff=A, --diff=ABE …)
//
// 데이터 (eval/data/, 저작권 때문에 git 제외)
//   transcripts.json   영상 14개 × 앞 75초 유튜브 자막 줄 { category, url, segs: [{ start, end, text }] }
//   resegment-gold.txt 정답: "# 영상이름" 아래 한 줄 = 정답 덩어리 하나 (AI가 만들고 나영이 검수, 12/8)
//     기준(학습용 덩어리): 문장마다 따로 · 문장끼리 잇는 and 앞은 자름 · 명사끼리 잇는 and는 안 자름 · 다른 접속사는 문맥
// 비교하는 것
//   원본 줄 = 유튜브가 준 줄 그대로 (기준선)
//   지금    = extension/content/resegment.js 그대로
//   후보 A · B · D · E = resegment.js를 읽을 때 메모리에서만 cutScore에 규칙을 끼워 넣음 (파일은 안 바뀜)
// 맞음 판정: 자른 자리(몇 번째 단어 앞)가 정답 자리와 ±1단어 안이면 맞음 (하나의 정답에는 하나만 짝지음)
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const SOURCE = read("extension/content/resegment.js");

// ── 후보 규칙 (메모리에서만) ──
// 12/8: 7개 규칙(A · D2 · E · N · H · I · P)을 resegment.js에 넣음 → "지금"이 그 결과, "이전"이 넣기 전
//   아래 A ~ ALL은 이제 "지금" 위에 한 번 더 두르는 거라 대부분 지금과 같게 나옴 (실험 기록용으로 남김)
const VARIANTS = {
  이전: { OLD: true },
  지금: {},
  A: { A: true }, // 부사 so (so much · so funny) 앞은 안 자름
  B: { B: true }, // and는 뒤에 주어 · then이 올 때만 자름 (문장끼리 잇는 and)
  D: { D: true }, // 줄 안에서도 주어(I'm · we · they …) 앞을 자를 자리로
  D2: { D2: true }, // D를 마침표 · 쉼표가 하나도 없는 줄(마침표 없는 자동 자막)에서만
  E: { E: true }, // oh 앞도 추임새처럼 자름
  ABE: { A: true, B: true, E: true },
  ABDE: { A: true, B: true, D: true, E: true },
  ABD2E: { A: true, B: true, D2: true, E: true },
  N: { N: true }, // 쉼표 뒤는 자를 자리로 안 봄 (쉼표 다음 접속사 · 추임새는 원래 규칙대로)
  AD2EN: { A: true, D2: true, E: true, N: true }, // B 빼고 + 쉼표 빼기
  H: { H: true }, // 12/8 wh-질문 시작(what · how · why · where · are/is there) 앞에서 자르고, 바로 뒤 do you에선 다시 안 자름
  AD2ENH: { A: true, D2: true, E: true, N: true, H: true },
  G: { G: true }, // 12/8 화자 바뀜 표시(- · >>) 앞에서 자름
  I: { I: true }, // 12/8 or는 뒤에 주어 · 질문(are you …)이 올 때만 자름 ("five or ten" 안 자름)
  P: { P: true }, // 12/8 please · thank you · let's 앞에서 자름 (could you please는 안 자름)
  AD2ENHG: { A: true, D2: true, E: true, N: true, H: true, G: true },
  AD2ENHI: { A: true, D2: true, E: true, N: true, H: true, I: true },
  AD2ENHP: { A: true, D2: true, E: true, N: true, H: true, P: true },
  ALL: { A: true, D2: true, E: true, N: true, H: true, G: true, I: true, P: true },
};
const LABELS = {
  이전: "이전 (12/7 규칙)",
  지금: "지금 규칙 (12/8 7개)",
  A: "A 부사 so 안 자름",
  B: "B and는 절일 때만",
  D: "D 줄 안 주어 앞",
  D2: "D2 D를 마침표 없는 줄만",
  E: "E oh 앞",
  ABE: "A+B+E",
  ABDE: "A+B+D+E",
  ABD2E: "A+B+D2+E",
  N: "N 쉼표 뒤 안 자름",
  AD2EN: "A+D2+E+N",
  H: "H wh-질문 시작",
  AD2ENH: "A+D2+E+N+H",
  G: "G 화자 표시 - >>",
  I: "I 명사 or 안 자름",
  P: "P please·thank·let's",
  AD2ENHG: "A+D2+E+N+H+G",
  AD2ENHI: "A+D2+E+N+H+I",
  AD2ENHP: "A+D2+E+N+H+P",
  ALL: "A+D2+E+N+H+G+I+P",
};

// 원래 cutScore 이름을 cutScore0으로 바꾸고, 앞뒤에 후보 규칙을 두른 새 cutScore를 붙임
const HOOK = `
// 12/8: SO_ADJ · CLAUSE_START · SUBJ_IN · PREV_GUARD · WH · WH_GUARD · P_GUARD는 이제 resegment.js에 있어서 여기서 다시 안 만듦
function cutScore(words, k) {
  if (V.OLD) return cutScoreBase(words, k); // 12/8: 7개 규칙 넣기 전 (12/7 규칙 + and 나열 예외)
  const w = norm(words[k]), next = norm(words[k + 1]), prev = norm(words[k - 1]);
  if (V.G && /^(-|>>)/.test(words[k] ?? "")) return 1; // 화자 바뀜: "- Yeah" · ">> I'm sorry"
  if (V.I && w === "or" && !CLAUSE_START.has(next) && !Q_AUX.has(next)) return 0; // 명사 or: "contacts or glasses"
  if (V.P && !P_GUARD.has(prev) && (w === "please" || w === "let's" || (w === "thank" && next === "you"))) return 1;
  if (V.H) {
    // wh 뒤 1~3단어 안의 "do you · are we" 같은 질문 시작은 이미 wh 질문 안이라 안 자름 ("how long | do you" → 한 덩어리)
    const recentWh = [1, 2, 3].some((d) => WH.has(norm(words[k - d])));
    if (recentWh && Q_AUX.has(w) && Q_PRON.has(next)) return 0;
    if (WH.has(w) && !WH_GUARD.has(prev)) return 1;
    if ((w === "are" || w === "is") && next === "there" && !WH_GUARD.has(prev)) return 1; // are there · is there
  }
  if (V.A && w === "so" && SO_ADJ.has(next)) return 0;
  if (V.B && w === "and" && !CLAUSE_START.has(next)) return 0;
  let ws = words;
  if (V.N && /,["')\\]]?$/.test(words[k - 1] ?? "")) { // HOOK은 \`글자\` 안이라 \\]로 써야 정규식에 \]가 남음
    ws = words.slice();
    ws[k - 1] = ws[k - 1].replace(/,(["')\\]]?)$/, "$1"); // 쉼표만 지운 복사본으로 점수 (접속사 · 추임새 · 질문 규칙은 그대로)
  }
  const s = cutScore0(ws, k);
  if (s) return s;
  if (V.E && w === "oh") return 1;
  if (V.D && SUBJ_IN.has(w) && !PREV_GUARD.has(prev)) return 1;
  const noPunct = !words.some((x) => /[.?!,;:]/.test(x)); // 이 줄(또는 경계 앞뒤 단어)에 문장 부호가 하나도 없음
  if (V.D2 && noPunct && SUBJ_IN.has(w) && !PREV_GUARD.has(prev)) return 1;
  return 0;
}`;
function loadResegment(flags) {
  if (!SOURCE.includes("function cutScore(words, k) {")) throw new Error("resegment.js의 cutScore 모양이 바뀜 → 평가 스크립트 HOOK 확인");
  const src = `const V = ${JSON.stringify(flags)};\n${SOURCE.replace("function cutScore(words, k) {", "function cutScore0(words, k) {")}\n${HOOK}`;
  return new Function(`${src}; return resegment;`)();
}

// ── 데이터 ──
const data = JSON.parse(read("eval/data/transcripts.json"));
const gold = {};
let cur = null;
for (const line of read("eval/data/resegment-gold.txt").split("\n")) {
  if (line.startsWith("# ")) gold[(cur = line.slice(2).trim())] = [];
  else if (line.trim()) gold[cur].push(line.trim());
}

const words = (s) => s.split(/\s+/).filter(Boolean);
function cutsOf(pieces) {
  const cuts = [];
  let n = 0;
  pieces.forEach((p, i) => {
    n += words(p).length;
    if (i < pieces.length - 1) cuts.push(n);
  });
  return cuts;
}
function match(pred, truth, tol = 1) {
  const used = new Set();
  let hit = 0;
  const wrong = [];
  for (const p of pred) {
    const t = truth.find((x) => !used.has(x) && Math.abs(x - p) <= tol);
    if (t === undefined) wrong.push(p);
    else (used.add(t), hit++);
  }
  return { hit, wrong, missed: truth.filter((t) => !used.has(t)) };
}
const score = (h, p, t) => {
  const prec = p ? h / p : 0;
  const rec = t ? h / t : 0;
  return { prec, rec, f1: prec + rec ? (2 * prec * rec) / (prec + rec) : 0 };
};
const f2 = (x) => x.toFixed(2);
const width = (s) => [...s].reduce((n, ch) => n + (/[ㄱ-힝]/.test(ch) ? 2 : 1), 0); // 한글 2칸
const pad = (s, n) => s + " ".repeat(Math.max(0, n - width(s)));

// 정답 확인: 정답의 단어가 원본과 같아야 비교가 됨
for (const [name, v] of Object.entries(data)) {
  const a = words(v.segs.map((s) => s.text).join(" "));
  const b = words((gold[name] ?? []).join(" "));
  const i = a.findIndex((w, j) => w !== b[j]);
  if (i >= 0 || a.length !== b.length) throw new Error(`정답 파일 [${name}] ${i >= 0 ? `${i + 1}번째 단어가 다름: "${a[i]}" ↔ "${b[i]}"` : "단어 수가 다름"}`);
}

// ── 규칙 하나 돌리기 → 카테고리별 결과 + 틀린 곳 ──
function run(key) {
  const reseg = key === "원본" ? null : loadResegment(VARIANTS[key]);
  const byCat = {};
  const all = { h: 0, p: 0, t: 0 };
  const diffs = [];
  for (const [name, v] of Object.entries(data)) {
    const segs = v.segs.map((s) => ({ ...s, time: "" }));
    const stream = words(segs.map((s) => s.text).join(" "));
    const pieces = reseg ? reseg(segs).map((s) => s.text) : segs.map((s) => s.text);
    if (words(pieces.join(" ")).join(" ") !== stream.join(" ")) throw new Error(`${key} ${name}: 쪼갠 뒤 단어가 원본과 다름`);
    const truth = cutsOf(gold[name]);
    const pred = cutsOf(pieces);
    const m = match(pred, truth);
    const c = (byCat[v.category] ??= { h: 0, p: 0, t: 0 });
    for (const o of [c, all]) (o.h += m.hit, o.p += pred.length, o.t += truth.length);
    const ctx = (k) => `${stream.slice(Math.max(0, k - 4), k).join(" ")} | ${stream.slice(k, k + 4).join(" ")}`;
    for (const k of m.wrong) diffs.push(`[${name}] 괜히 자름: ${ctx(k)}`);
    for (const k of m.missed) diffs.push(`[${name}] 놓침: ${ctx(k)}`);
  }
  return { byCat, all, diffs };
}

const keys = ["원본", ...Object.keys(VARIANTS)];
const results = Object.fromEntries(keys.map((k) => [k, run(k)]));
const totalTruth = results["원본"].all.t;

console.log(`\n자막 쪼개기 평가 — 영상 ${Object.keys(data).length}개 · 정답 자르기 ${totalTruth}곳 · ±1단어까지 맞음\n`);
console.log(`${pad("규칙", 22)}| 정밀도  재현율   F1   | 괜히 자름  놓침`);
console.log("-".repeat(22) + "+------------------------+----------------");
for (const k of keys) {
  const { all } = results[k];
  const s = score(all.h, all.p, all.t);
  console.log(`${pad(k === "원본" ? "원본 유튜브 줄" : LABELS[k], 22)}|  ${f2(s.prec)}    ${f2(s.rec)}   ${f2(s.f1)}  |   ${String(all.p - all.h).padStart(3)}     ${String(all.t - all.h).padStart(3)}`);
}

console.log(`\n카테고리별 F1`);
const cats = Object.keys(results["원본"].byCat);
console.log(`${pad("카테고리", 12)}|${keys.map((k) => pad(k === "원본" ? " 원본" : ` ${k}`, 7)).join("")}`);
for (const c of cats)
  console.log(`${pad(c, 12)}|${keys.map((k) => { const o = results[k].byCat[c]; return pad(` ${f2(score(o.h, o.p, o.t).f1)}`, 7); }).join("")}`);

console.log("\n정밀도 = 규칙이 자른 곳 중 맞은 비율 (낮으면 괜히 많이 자름) · 재현율 = 정답 중 규칙이 잡은 비율 (낮으면 놓침)");
const diffArg = process.argv.find((a) => a.startsWith("--diff"));
if (diffArg) {
  const k = diffArg.split("=")[1] || "지금";
  console.log(`\n틀린 곳 — ${LABELS[k] ?? k}`);
  for (const d of results[k].diffs) console.log(`  ${d}`);
} else console.log("틀린 곳 보기: node eval/resegment-eval.mjs --diff=지금 (또는 A · B · D · D2 · E · ABE · ABDE · ABD2E · N · AD2EN · H · AD2ENH · G · I · P · AD2ENHG · AD2ENHI · AD2ENHP · ALL)");
