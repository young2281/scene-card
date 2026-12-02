-- 원본 덱/카드를 지워도 남이 저장한 복사본은 남게 (12/2 결정)
-- 지금 FK는 기본값(no action)이라 복사본이 있으면 원본 삭제가 막힘(23503)
-- → on delete set null: 원본이 지워지면 복사본의 source_deck_id / source_card_id만 null이 됨
--
-- 원본이 지워진 복사본도 "저장한 덱"으로 남도록, 구분은 is_saved 칸으로 함
--    (다음 마이그레이션 decks_is_saved, 12/2 결정: 옵션 A)
--
-- FK 이름은 대시보드에서 테이블을 만들 때 자동으로 정해졌을 수 있어서, 이름을 찾아서 지우고 다시 만듦

do $$
declare c text;
begin
  -- decks.source_deck_id → decks.id
  for c in
    select con.conname from pg_constraint con
    join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any(con.conkey)
    where con.conrelid = 'public.decks'::regclass and con.contype = 'f' and att.attname = 'source_deck_id'
  loop
    execute format('alter table public.decks drop constraint %I', c);
  end loop;

  -- cards.source_card_id → cards.id
  for c in
    select con.conname from pg_constraint con
    join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any(con.conkey)
    where con.conrelid = 'public.cards'::regclass and con.contype = 'f' and att.attname = 'source_card_id'
  loop
    execute format('alter table public.cards drop constraint %I', c);
  end loop;
end $$;

alter table public.decks
  add constraint decks_source_deck_id_fkey
  foreign key (source_deck_id) references public.decks(id) on delete set null;

alter table public.cards
  add constraint cards_source_card_id_fkey
  foreign key (source_card_id) references public.cards(id) on delete set null;
