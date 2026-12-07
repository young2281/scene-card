// extension/tests/resegment.test.mjs — 자막 쪼개기: "내가 정한 규칙"이 지켜지는지 기록 (12/8)
// 자연스러운가(언어 감각)는 여기서 판단하지 않음 → 정한 결정을 나중에 실수로 깨뜨리지 않았는지만 봄
// 실행: cd ~/Desktop/SceneCard && node --test extension/tests/*.test.mjs   (설치 필요 없음 · Node 내장 테스트)
// resegment.js는 크롬 content script라 export가 없음 → 파일 글을 읽어 함수만 꺼내 씀 (원본 수정 없음)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../content/resegment.js", import.meta.url), "utf8");
const { splitByMarks } = new Function(`${src}; return { splitByMarks };`)();

// 문장 → 잘린 조각들 (글자)
const pieces = (sentence) => {
  const words = sentence.split(" ");
  return splitByMarks(words).map(([a, b]) => words.slice(a, b).join(" "));
};

test("12/8 결정: and 나열(A and B and C)은 안 자름", () => {
  assert.deepEqual(pieces("we bought bread and milk and eggs for dinner"), ["we bought bread and milk and eggs for dinner"]);
});

test("and가 하나면 지금처럼 and 앞에서 자름", () => {
  assert.deepEqual(pieces("I was tired and I went home"), ["I was tired", "and I went home"]);
});

test("12/7 결정: 3단어보다 짧은 조각은 안 만듦 (Okay. 한 단어 조각 X)", () => {
  assert.deepEqual(pieces("Okay. I think we should go now"), ["Okay. I think we should go now"]);
});

test("12/7 결정: 질문 시작(do you) 앞에서 자름", () => {
  assert.deepEqual(pieces("I was thinking about it do you want to come with us"), ["I was thinking about it", "do you want to come with us"]);
});

test("12/7 결정: what 뒤의 do you는 질문 시작으로 안 봄 (문장 중간)", () => {
  assert.deepEqual(pieces("so what do you want to do today then"), ["so what do you want to do today then"]);
});

test("or도 접속사로 자름 (나열 예외는 and만)", () => {
  assert.deepEqual(pieces("you can stay here or you can go home now"), ["you can stay here", "or you can go home now"]);
});

// 언어 감각과 상관없이 절대 틀리면 안 되는 것: 단어를 빠뜨리거나 겹치지 않음
test("조각을 이으면 원래 문장 그대로 (빠지거나 겹치는 단어 없음)", () => {
  const samples = [
    "we bought bread and milk and eggs for dinner",
    "Okay. I think we should go now, but honestly I am not sure if they will come and then what?",
    "yeah so have you ever been there because I went last year and it was amazing, really",
    "a b c d e f g h i j k l m n o p q r s t u v w x y z aa bb cc dd ee ff gg hh ii",
  ];
  for (const s of samples) assert.equal(pieces(s).join(" "), s);
});
