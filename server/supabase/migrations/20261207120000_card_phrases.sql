-- 형광펜으로 칠한 표현 (12/7) — 나중에 뜻 표시 · 단어장까지 이 표 하나로
-- 저장 방식 (12/7 나영 결정): 글자 · 단어 "위치"가 아니라 표현 글자 그대로 + occurrence
--   위치로 저장하면 문장을 고칠 때 틀어짐 → 표현을 저장하고, 보여 줄 때 문장에서 다시 찾아 칠함
--   occurrence: 같은 표현이 문장에 여러 번 나오면 몇 번째인지 (0부터, 대소문자 무시). 보통 0
-- meaning: 다음 단계(뜻 표시 · 단어장)용 빈 칸. 지금은 ''
-- 카드를 지우면 같이 지워짐 · 내 것만 (서버가 owner_id로 확인, secret 키라 RLS는 켜 두기만)
-- (하다 만 첫 버전: start_index · end_index 글자 위치 → 위 이유로 바꿈, db push 전이라 같은 파일을 고쳐 씀)

create table if not exists public.card_phrases (
  id          bigint generated always as identity primary key,
  owner_id    uuid        not null references public.profiles(id) on delete cascade,
  card_id     bigint      not null references public.cards(id) on delete cascade,
  text        text        not null check (char_length(text) between 1 and 200),
  occurrence  integer     not null default 0 check (occurrence >= 0),
  meaning     text        not null default '',
  created_at  timestamptz not null default now()
);

-- 같은 카드에 같은 표현(대소문자 무시) · 같은 occurrence는 한 번만
create unique index if not exists card_phrases_unique_idx on public.card_phrases (card_id, lower(text), occurrence);
create index if not exists card_phrases_owner_time_idx on public.card_phrases (owner_id, created_at desc); -- 단어장 (최근순)

alter table public.card_phrases enable row level security; -- 정책 없음 = 브라우저 키로는 못 읽음 (서버만)

-- 카드 저장 함수에 p_phrases 추가 → 카드 저장 · 덱 넣기 · 표현 저장을 한 트랜잭션 · 한 번 호출로
--   인자 목록이 바뀌면 create or replace가 새 함수(오버로드)를 하나 더 만들어서 rpc가 헷갈림 → 옛 함수를 먼저 지움
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'scenecard_create_card'
  loop
    execute format('drop function %s', f);
  end loop;
end $$;

create function public.scenecard_create_card(
  p_owner_id      uuid,
  p_video_id      public.cards.video_id%type,
  p_original      public.cards.original%type,
  p_translation   public.cards.translation%type,
  p_memo          public.cards.memo%type,
  p_start_seconds public.cards.start_seconds%type,
  p_end_seconds   public.cards.end_seconds%type,
  p_deck_id       public.decks.id%type default null,  -- null = 덱 없이 저장 ("정리 안 된 카드")
  p_phrases       jsonb default '[]'::jsonb             -- 12/7: [{ "text": "call you", "occurrence": 0 }] (서버가 검사한 값)
)
returns setof public.cards
language plpgsql security invoker set search_path = '' as $$
declare
  v_card public.cards;
  v_pos  public.deck_cards.position%type;
begin
  -- ① 덱에 넣을 거면 "내 덱인지" 확인 + 그 덱 줄을 잠금(for update) — 동시에 넣어도 position이 안 겹치게
  if p_deck_id is not null then
    perform 1 from public.decks
      where id = p_deck_id and owner_id = p_owner_id
      for update;
    if not found then raise exception 'DECK_NOT_FOUND'; end if;
  end if;

  -- ② 카드 저장
  insert into public.cards (owner_id, video_id, original, translation, memo, start_seconds, end_seconds)
  values (p_owner_id, p_video_id, p_original, p_translation, p_memo, p_start_seconds, p_end_seconds)
  returning * into v_card;

  -- ③ 덱 맨 뒤에 연결 + 덱 updated_at 갱신 (card_count는 트리거가 +1)
  if p_deck_id is not null then
    select coalesce(max(position), 0) + 1 into v_pos
      from public.deck_cards where deck_id = p_deck_id;
    insert into public.deck_cards (deck_id, card_id, position)
      values (p_deck_id, v_card.id, v_pos);
    update public.decks set updated_at = now() where id = p_deck_id;
  end if;

  -- ④ 12/7: 칠한 표현 저장 (없으면 아무것도 안 함). 여기서 실패해도 ②③까지 전부 취소
  insert into public.card_phrases (owner_id, card_id, text, occurrence)
  select p_owner_id, v_card.id, x.text, x.occurrence
  from jsonb_to_recordset(coalesce(p_phrases, '[]'::jsonb)) as x(text text, occurrence integer);

  return next v_card;
end $$;

-- 앱(anon/authenticated)이 rpc로 직접 부르지 못하게, 서버(service_role)만 (전 함수와 같게)
-- 인자 타입을 %type으로 써서 실제 타입 목록을 몰라도 되게, 이름으로 찾아서 권한을 바꿈
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'scenecard_create_card'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
