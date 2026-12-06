// src/services/translate.service.ts
// 역할: 영어 문장 → 한국어 해석. 캐시(translations 표)를 먼저 보고, 없으면 번역 엔진 호출
//   엔진 2개 (12/6): google = 기본 자동 번역 (Cloud Translation Basic v2)
//                    ai     = "AI로 다시 해석" 버튼 (Gemini). 숙어 · 끊긴 자막을 자연스럽게
//   흐름: 문장 정리 → 캐시 조회(문장 · 언어 · 엔진) → (없으면) 엔진 호출 → 캐시 저장 → { translated, cached }
//   키는 server/.env의 GOOGLE_TRANSLATE_API_KEY · GEMINI_API_KEY (확장 · 웹에는 절대 안 둠)
// 공식 문서: https://cloud.google.com/translate/docs/basic/translating-text
//            https://ai.google.dev/gemini-api/docs (generateContent)

import { getSupabase, throwDatabaseError } from "../config/supabase";
import { objectBody, textField } from "../utils/input";
import HttpError from "../utils/httpError";

const GOOGLE_URL = "https://translation.googleapis.com/language/translate/v2";
const TARGETS = ["ko"]; // 지금은 한국어만. 다른 언어를 열려면 여기에 추가
const MAX_LEN = 500; // 카드 문장(original) 최대 길이와 같게
const GOOGLE_TIMEOUT_MS = 8_000; // 확장의 10초 제한보다 짧게 → 확장에는 "시간 초과" 대신 서버 메시지가 감
const GEMINI_TIMEOUT_MS = 9_000; // AI는 1~3초쯤. 그래도 확장 10초 제한 안쪽으로
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const ENGINES = ["google", "ai"] as const;
type Engine = (typeof ENGINES)[number];

export type TranslateResult = { translated: string; cached: boolean };

// 캐시 키를 맞추려고 정리: "  Hello   world " → "Hello world"
function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

// ── Google 호출 ──
async function callGoogle(text: string, target: string): Promise<string> {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY?.trim();
  if (!key)
    throw new HttpError(
      503,
      "번역 기능이 아직 설정되지 않았습니다. (서버 GOOGLE_TRANSLATE_API_KEY)",
    );

  let res: Response;
  try {
    // 키는 주소(?key=)로 보내는 게 Basic v2 방식. 이 요청은 서버 → Google이라 브라우저에 안 보임
    res = await fetch(`${GOOGLE_URL}?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // format: "text" → 안 넣으면 HTML로 보고 ' 를 &#39; 처럼 바꿔서 돌려줌
      body: JSON.stringify({ q: text, source: "en", target, format: "text" }),
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
  } catch {
    throw new HttpError(502, "번역 서버에 연결하지 못했습니다.");
  }
  const json = (await res.json().catch(() => ({}))) as {
    data?: { translations?: { translatedText?: string }[] };
    error?: { message?: string };
  };
  if (!res.ok) {
    // 키가 틀림 · API 사용 안 함 · 결제 계정 없음 등 → 원인은 서버 로그에만 (사용자에겐 짧게)
    console.error("[translate] Google 오류", res.status, json.error?.message);
    throw new HttpError(502, "번역 서버에 문제가 있습니다.");
  }
  const translated = json.data?.translations?.[0]?.translatedText;
  if (!translated) throw new HttpError(502, "번역 결과가 비어 있습니다.");
  return translated;
}

// ── Gemini 호출 (engine: "ai") ──
// 모델 이름은 코드에 박지 않고 env로 (AI Studio에서 보이는 이름 그대로. 바꿀 때 코드 수정 X)
async function callGemini(text: string): Promise<string> {
  // 지시문: 해석 한 줄만 돌려받기 (설명 · 따옴표 · 원문 반복 없이 → 그대로 해석 칸에 넣음)
  const prompt = [
    "다음은 영어 영상 자막 한 줄이다. 자연스러운 한국어 구어체로 해석해라.",
    "숙어 · 구동사는 글자 그대로가 아니라 뜻으로 옮기고, 문장이 중간에 끊겨 있어도 어색하지 않게 옮겨라.",
    "해석 문장만 출력하고, 설명 · 따옴표 · 원문은 쓰지 마라.",
    "",
    text,
  ].join("\n");
  return askGemini(prompt);
}

// Gemini 한 번 부르기 (12/7: 해석 · 표현 뜻이 같이 씀 → 키 확인 · 타임아웃 · 에러 처리를 한 곳에)
//   json: true면 JSON으로만 답하게 (responseMimeType) → 표현 여러 개를 한 번에 받을 때
async function askGemini(prompt: string, json = false): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!key || !model)
    throw new HttpError(503, "AI 해석이 아직 설정되지 않았습니다. (서버 GEMINI_API_KEY · GEMINI_MODEL)");

  let res: Response;
  try {
    // 키는 헤더(x-goog-api-key)로. 서버 → Google이라 브라우저에 안 보임
    res = await fetch(`${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        ...(json ? { generationConfig: { responseMimeType: "application/json" } } : {}),
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
  } catch (e) {
    // ✏️ 12/7: 시간 초과 · 연결 실패를 나눔 + 진짜 원인을 터미널에 남김 (이름 · cause)
    const err = e as Error & { cause?: unknown };
    console.error("[translate] Gemini 요청 실패", err.name, err.message, err.cause ?? "");
    if (err.name === "TimeoutError") // AbortSignal.timeout이 끊음 = 9초 안에 응답 없음
      throw new HttpError(504, "AI 해석 시간이 초과됐어요. 다시 눌러 주세요.");
    throw new HttpError(502, "AI 해석 서버에 연결하지 못했습니다.");
  }
  const body = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
  };
  if (res.status === 429) // 무료 한도(분당 · 하루) 초과
    throw new HttpError(429, "AI 해석 한도가 찼어요. 잠시 후 다시 해 주세요.");
  if (!res.ok) {
    console.error("[translate] Gemini 오류", res.status, body.error?.message);
    // ✏️ 12/7: 서버 위치가 Gemini 지원 지역이 아니면 Google이 400 "User location is not supported"로 거절함
    //   (Render 싱가포르 리전에서 확인) → 우리 버그가 아니라 설정 문제라 503 (터미널 [server error] 로그도 안 남김)
    if (body.error?.message?.includes("User location is not supported"))
      throw new HttpError(503, "지금 서버 위치에서는 AI 해석을 쓸 수 없어요. 기본 번역을 써 주세요.");
    throw new HttpError(502, "AI 해석 서버에 문제가 있습니다.");
  }
  const text = body.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new HttpError(502, "AI 해석 결과가 비어 있습니다.");
  return text;
}

// ── 표현 뜻 여러 개를 한 번에 (12/7 단어장) ──
// "이 문장에서의 뜻"을 물음 (green light → 신호등이 아니라 "허락") · 한국어 짧게
// 결과는 들어온 순서대로 뜻 배열. 못 받은 칸은 "" (다음에 다시 채움)
export async function explainPhrases(items: { phrase: string; sentence: string }[]): Promise<string[]> {
  if (!items.length) return [];
  const list = items.map((it, i) => ({ i, phrase: it.phrase, sentence: it.sentence }));
  const prompt = [
    "아래는 영어 문장과 그 안에서 학습자가 표시한 표현 목록이다.",
    "각 표현이 그 문장 안에서 뜻하는 바를 한국어로 짧게(20자 안팎) 써라.",
    "숙어 · 구동사는 글자 그대로가 아니라 문장 속 뜻으로. 설명 · 예문 · 품사는 쓰지 마라.",
    '[{"i": 번호, "m": "뜻"}] 모양의 JSON 배열만 출력해라.',
    "",
    JSON.stringify(list),
  ].join("\n");
  const raw = await askGemini(prompt, true);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(502, "AI 뜻 결과를 읽지 못했습니다.");
  }
  const out = items.map(() => "");
  if (Array.isArray(parsed))
    for (const r of parsed as { i?: unknown; m?: unknown }[])
      if (typeof r?.i === "number" && typeof r?.m === "string" && r.i >= 0 && r.i < out.length)
        out[r.i] = r.m.trim().slice(0, 100);
  return out;
}

// ── POST /api/translate ──
// body: { text, target?, engine? } → { translated, cached }   engine 기본 "google", "ai" = Gemini
export async function translate(body: unknown): Promise<TranslateResult> {
  const b = objectBody(body);
  const text = normalize(textField(b.text, "text", true, MAX_LEN)); // 필수 · 최대 500자
  const target = b.target === undefined ? "ko" : textField(b.target, "target");
  if (!TARGETS.includes(target))
    throw new HttpError(400, "지원하지 않는 언어입니다.");
  const engine = (b.engine === undefined ? "google" : b.engine) as Engine;
  if (!ENGINES.includes(engine))
    throw new HttpError(400, "지원하지 않는 번역 방식입니다.");

  const db = getSupabase();

  // 1) 캐시: 같은 문장 · 같은 언어 · 같은 엔진이 있으면 다시 안 부름 (돈 · 한도 · 시간 절약)
  const hit = await db
    .from("translations")
    .select("translated")
    .eq("source_text", text)
    .eq("target_lang", target)
    .eq("engine", engine)
    .maybeSingle();
  if (hit.error) throwDatabaseError(hit.error);
  if (hit.data) return { translated: hit.data.translated, cached: true };

  // 2) 엔진 호출 (ai는 지금 한국어만 지시문에 맞춰 둠)
  const translated = engine === "ai" ? await callGemini(text) : await callGoogle(text, target);

  // 3) 캐시에 저장. 두 요청이 동시에 와도 unique 덕분에 한 줄만 남음 (onConflict = 이미 있으면 덮어씀)
  //    저장이 실패해도 번역 결과는 돌려줌 (캐시는 있으면 좋은 것이라서)
  const saved = await db
    .from("translations")
    .upsert(
      { source_text: text, target_lang: target, engine, translated },
      { onConflict: "source_text,target_lang,engine" },
    );
  if (saved.error)
    console.error("[translate] 캐시 저장 실패", saved.error.message);

  return { translated, cached: false };
}
