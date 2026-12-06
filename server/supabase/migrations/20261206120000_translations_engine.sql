-- 번역 캐시에 "누가 번역했는지" 칸 추가 (12/6): google(기본 자동 번역) · ai(Gemini, 버튼 눌렀을 때만)
-- 같은 문장이라도 Google 결과와 AI 결과를 따로 저장 → AI도 같은 문장은 한 번만 부름 (무료 한도 아낌)
-- ⚠️ 서버 코드(engine 조회)를 배포하기 "전에" 이걸 먼저 실행해야 함

alter table public.translations
  add column if not exists engine text not null default 'google'
  check (engine in ('google', 'ai'));          -- 기존 줄은 전부 google로 채워짐

-- 예전 unique(문장, 언어) → (문장, 언어, 엔진). 이름은 Postgres가 자동으로 붙인 기본 이름
alter table public.translations
  drop constraint if exists translations_source_text_target_lang_key;
alter table public.translations
  add constraint translations_source_text_target_lang_engine_key
  unique (source_text, target_lang, engine);
