-- 카드 저장(+ 덱에 넣기)을 한 트랜잭션으로 (12/2 결정)
-- 전에는 서버가 ① 카드 insert ② 덱 마지막 position 조회 ③ deck_cards insert 를 따로 보내고,
--   ③이 실패하면 ①을 서버가 다시 지우는 "뒤처리" 방식이었음 → 지우기까지 실패하면 카드가 남음
-- DB 함수 하나 안에서 하면 함수 전체가 한 트랜잭션 → 어디서든 실패하면 전부 취소(rollback)
--
-- 입력 검사(videoId 형식, 글자 수, 시작 < 끝)는 서버(TS)가 먼저 하고, 여기서는 저장만 함

create or replace function public.scenecard_create_card(
  p_owner_id      uuid,
  p_video_id      public.cards.video_id%type,
  p_original      public.cards.original%type,
  p_translation   public.cards.translation%type,
  p_memo          public.cards.memo%type,
  p_start_seconds public.cards.start_seconds%type,
  p_end_seconds   public.cards.end_seconds%type,
  p_deck_id       public.decks.id%type default null  -- null = 덱 없이 저장 ("정리 안 된 카드")
)
returns setof public.cards
language plpgsql security invoker set search_path = '' as $$
declare
  v_card public.cards;
  v_pos  public.deck_cards.position%type;
begin
  -- ① 덱에 넣을 거면 "내 덱인지" 확인 + 그 덱 줄을 잠금(for update)
  --    잠그는 이유: 두 요청이 동시에 같은 덱에 넣으면 둘 다 같은 "마지막 + 1" position을 받을 수 있음
  --    → 먼저 온 요청이 끝날 때까지 다음 요청이 여기서 기다림
  if p_deck_id is not null then
    perform 1 from public.decks
      where id = p_deck_id and owner_id = p_owner_id
      for update;
    if not found then raise exception 'DECK_NOT_FOUND'; end if; -- 남의 덱이면 카드도 저장 안 됨
  end if;

  -- ② 카드 저장
  insert into public.cards (owner_id, video_id, original, translation, memo, start_seconds, end_seconds)
  values (p_owner_id, p_video_id, p_original, p_translation, p_memo, p_start_seconds, p_end_seconds)
  returning * into v_card;

  -- ③ 덱 맨 뒤에 연결 + 덱 updated_at 갱신 (card_count는 트리거가 +1)
  --    여기서 실패하면 ②도 같이 취소됨
  if p_deck_id is not null then
    select coalesce(max(position), 0) + 1 into v_pos
      from public.deck_cards where deck_id = p_deck_id;
    insert into public.deck_cards (deck_id, card_id, position)
      values (p_deck_id, v_card.id, v_pos);
    update public.decks set updated_at = now() where id = p_deck_id;
  end if;

  return next v_card; -- 저장된 카드 한 줄을 돌려줌
end $$;

-- 앱(anon/authenticated)이 rpc로 직접 부르지 못하게, 서버(service_role)만
-- 인자 타입을 %type으로 썼기 때문에 실제 타입 목록을 몰라도 되게, 함수 이름으로 찾아서 권한을 바꿈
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
