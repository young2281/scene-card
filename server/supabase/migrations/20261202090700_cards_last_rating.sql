-- 카드의 "마지막 평가"를 저장 (12/2 결정: 복습 우선순위용)
-- 우선순위: 어려움(1) → 새 카드 → 중간(2) → 쉬움(3)
-- 전에는 easy_streak만 있어서 어려움 · 중간이 둘 다 0이라 구분이 안 됐음
--   last_rating null = 한 번도 평가 안 함 (새 카드)

alter table public.cards
  add column if not exists last_rating smallint
  check (last_rating in (1, 2, 3));

-- 이미 복습한 카드는 review_logs의 마지막 기록으로 채움
update public.cards c
   set last_rating = l.rating
  from (
    select distinct on (card_id) card_id, rating
      from public.review_logs
     where card_id is not null
     order by card_id, reviewed_at desc  -- 카드마다 가장 최근 기록 한 줄
  ) l
 where l.card_id = c.id;

-- 복습 저장 함수가 last_rating도 같이 저장하도록 다시 만듦 (인자는 그대로 → 서버 코드 안 바뀜)
create or replace function public.scenecard_review_card(
  p_owner_id       uuid,
  p_card_id        bigint,
  p_rating         int,
  p_easy_streak    int,
  p_interval_days  int,
  p_reviewed_at    timestamptz,
  p_next_review_at timestamptz
)
returns setof public.cards
language plpgsql security invoker set search_path = '' as $$
begin
  return query
    update public.cards
       set easy_streak      = p_easy_streak,
           interval_days    = p_interval_days,
           last_rating      = p_rating,          -- 12/2 추가
           last_reviewed_at = p_reviewed_at,
           next_review_at   = p_next_review_at
     where id = p_card_id and owner_id = p_owner_id
    returning *;
  if not found then raise exception 'CARD_NOT_FOUND'; end if;

  insert into public.review_logs (card_id, owner_id, rating, reviewed_at)
  values (p_card_id, p_owner_id, p_rating, p_reviewed_at);
end $$;
-- create or replace는 기존 권한(revoke/grant)을 그대로 유지함
