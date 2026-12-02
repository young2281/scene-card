-- decks.card_count를 DB가 자동으로 계산 (12/2 결정)
-- 전에는 service가 deck_cards를 바꿀 때마다 card_count를 직접 update → 카드 삭제 등에서 까먹기 쉬움
-- 이제 deck_cards에 행이 들어오거나(INSERT) 빠지면(DELETE, 카드 삭제 cascade 포함) 그 덱의 개수를 다시 셈

create or replace function public.scenecard_sync_deck_card_count()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- new = 새로 들어온 행, old = 빠진 행. UPDATE로 deck_id가 바뀌면 두 덱 모두 다시 셈
  if tg_op in ('INSERT', 'UPDATE') then
    update public.decks
      set card_count = (select count(*) from public.deck_cards where deck_id = new.deck_id)
      where id = new.deck_id;
  end if;
  if tg_op in ('DELETE', 'UPDATE') then
    update public.decks
      set card_count = (select count(*) from public.deck_cards where deck_id = old.deck_id)
      where id = old.deck_id; -- 덱 자체가 지워지는 중이면 해당 행이 없어서 그냥 지나감
  end if;
  return null; -- after 트리거라 반환값은 안 쓰임
end $$;

drop trigger if exists scenecard_deck_cards_count on public.deck_cards;
create trigger scenecard_deck_cards_count
  after insert or update or delete on public.deck_cards
  for each row execute function public.scenecard_sync_deck_card_count();

-- 지금 들어 있는 덱들도 한 번 맞춰 둠
update public.decks d
  set card_count = (select count(*) from public.deck_cards dc where dc.deck_id = d.id);

-- 트리거 전용 함수: 앱(anon/authenticated)이 rpc로 직접 부르지 못하게
revoke all on function public.scenecard_sync_deck_card_count() from public, anon, authenticated;
