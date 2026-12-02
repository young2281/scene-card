-- 카드를 지울 때 연결된 데이터 규칙 (12/2 결정)
--   deck_cards  (덱-카드 연결) → 같이 지움 (on delete cascade). 덱에서 빠지고 card_count는 트리거가 -1
--   review_logs (복습 기록)    → 남김 (on delete set null). card_id만 null이 되고 기록 줄은 그대로
--     → 히트맵 · 연속 학습일 · "총 복습 횟수"가 카드를 지워도 줄지 않음
-- 덱을 지울 때 deck_cards도 같이 지우도록 deck_id 쪽도 cascade로 확실히 해 둠
--
-- FK 이름은 대시보드에서 자동으로 정해졌을 수 있어서, 칸 이름으로 찾아서 지우고 다시 만듦

do $$
declare c text;
begin
  for c in
    select con.conname from pg_constraint con
    join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any(con.conkey)
    where con.contype = 'f'
      and (
        (con.conrelid = 'public.deck_cards'::regclass and att.attname in ('card_id', 'deck_id'))
        or (con.conrelid = 'public.review_logs'::regclass and att.attname = 'card_id')
      )
  loop
    execute format('alter table %s drop constraint %I',
      (select conrelid::regclass from pg_constraint where conname = c limit 1), c);
  end loop;
end $$;

alter table public.deck_cards
  add constraint deck_cards_card_id_fkey
  foreign key (card_id) references public.cards(id) on delete cascade,
  add constraint deck_cards_deck_id_fkey
  foreign key (deck_id) references public.decks(id) on delete cascade;

-- set null을 하려면 칸이 null을 허용해야 함
alter table public.review_logs alter column card_id drop not null;
alter table public.review_logs
  add constraint review_logs_card_id_fkey
  foreign key (card_id) references public.cards(id) on delete set null;
