-- 저장 수 · 저장 기록 (12/6): 장면 둘러보기 인기 칸 · 인기 덱 정렬용
-- 결정 (문서 "보류 기능 설계" 1번 D2 · "카드 저장 수 · ✓ 표시"):
--   - 저장 수 = "몇 명이 담았나" (숫자 하나). 복사본을 지워도 줄지 않음 → 삽입 때만 +1
--   - 저장 기록 = "무엇을 언제" 저장했는지 (누가는 안 남김) → "최근 7일 저장 수" 계산용
--   - 덱 통째 저장도 카드 복사본을 만들기 때문에 그 덱 카드 전부 자동 +1 (앱 코드 수정 없음)
--   - 알고 간 한계: 같은 사람이 담았다 지우고 다시 담으면 +2
-- ⚠️ 나영이 npx supabase db push로 실행. 실행 후 npm run types로 타입 다시 만들기

-- ── 1) 저장 기록 표 (서버만 읽고 씀: RLS 켜고 정책 없음) ──
create table if not exists public.deck_save_events (
  id         bigint generated always as identity primary key,
  deck_id    bigint      not null references public.decks(id) on delete cascade, -- 원본 덱이 지워지면 기록도 같이
  created_at timestamptz not null default now()
);
create table if not exists public.card_save_events (
  id         bigint generated always as identity primary key,
  card_id    bigint      not null references public.cards(id) on delete cascade,
  created_at timestamptz not null default now()
);
-- "이 덱/카드의 최근 7일 저장 수"를 셀 때 쓰는 인덱스
create index if not exists deck_save_events_deck_created_idx on public.deck_save_events (deck_id, created_at);
create index if not exists card_save_events_card_created_idx on public.card_save_events (card_id, created_at);
alter table public.deck_save_events enable row level security;
alter table public.card_save_events enable row level security;

-- ── 2) 전체 저장 수 칸 ──
alter table public.decks add column if not exists save_count integer not null default 0;
alter table public.cards add column if not exists save_count integer not null default 0;

-- ── 3) 트리거: 복사본이 생기면 원본 +1 + 기록 한 줄 ──
-- security definer: 저장한 사람은 남의 원본 카드/덱을 고칠 권한이 없어서, 이 함수만 대신 고침
-- search_path 고정: security definer 함수에서 다른 스키마의 같은 이름 표로 바꿔치기 당하지 않게
create or replace function public.count_card_save() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.source_card_id is not null then
    update public.cards set save_count = save_count + 1 where id = new.source_card_id;
    insert into public.card_save_events (card_id) values (new.source_card_id);
  end if;
  return new;
end $$;

drop trigger if exists cards_count_save on public.cards;
create trigger cards_count_save after insert on public.cards
  for each row execute function public.count_card_save();

create or replace function public.count_deck_save() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.source_deck_id is not null then
    update public.decks set save_count = save_count + 1 where id = new.source_deck_id;
    insert into public.deck_save_events (deck_id) values (new.source_deck_id);
  end if;
  return new;
end $$;

drop trigger if exists decks_count_save on public.decks;
create trigger decks_count_save after insert on public.decks
  for each row execute function public.count_deck_save();

-- ── 4) 처음 값: 지금 남아 있는 복사본 수로 채움 (이미 지워진 복사본은 알 수 없음, 기록 표는 오늘부터 쌓임) ──
update public.cards c set save_count = (select count(*) from public.cards x where x.source_card_id = c.id);
update public.decks d set save_count = (select count(*) from public.decks x where x.source_deck_id = d.id);

-- ── 5) 장면 둘러보기 · 담기 확인이 빠르게 쓰는 인덱스 (이미 있으면 건너뜀) ──
create index if not exists decks_public_category_idx on public.decks (is_public, is_saved, category); -- 공개 덱 · 주제별
create index if not exists deck_cards_card_idx on public.deck_cards (card_id);                       -- 카드 → 속한 덱
create index if not exists cards_owner_source_idx on public.cards (owner_id, source_card_id);        -- 내 카드 중 이 원본 복사본 있나(409 검사)
create index if not exists cards_save_count_idx on public.cards (save_count desc);                   -- 인기 칸 (전체 저장 수 순)
