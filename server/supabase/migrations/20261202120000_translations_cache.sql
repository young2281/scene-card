-- 번역 캐시 (12/2): 같은 문장은 한 번만 Google에 물어보려고 결과를 저장해 두는 표
-- 유저와 상관없는 공용 표 (문장 → 해석). 유저 정보는 안 넣음
-- 서버(secret 키)만 읽고 씀 → RLS를 켜고 정책은 만들지 않음 = 앱 · 확장(publishable 키)에선 못 봄

create table if not exists public.translations (
  id          bigint generated always as identity primary key,
  source_text text        not null,            -- 정리한 원문 (앞뒤 공백 제거, 공백 여러 개 → 하나)
  target_lang text        not null default 'ko',
  translated  text        not null,
  created_at  timestamptz not null default now(),
  unique (source_text, target_lang)            -- 같은 문장 · 같은 언어는 한 줄만 (동시에 두 번 저장돼도 한 줄)
);

alter table public.translations enable row level security;
