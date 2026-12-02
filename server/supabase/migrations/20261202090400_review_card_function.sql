-- 복습 평가 저장을 한 트랜잭션으로 (12/2 결정)
-- 전에는 서버가 ① cards update ② review_logs insert 를 따로 보내서,
--   ①만 성공하고 ②가 실패하면 "복습은 반영됐는데 기록이 없음" 상태가 남을 수 있었음
-- DB 함수 하나 안에서 두 개를 하면, 함수 전체가 한 트랜잭션 → 하나라도 실패하면 둘 다 취소(rollback)
--
-- 간격 계산(nextReview)은 서버(TS)에서 하고, 여기서는 계산된 값을 "같이 저장"만 함

create or replace function public.scenecard_review_card(
  p_owner_id       uuid,
  p_card_id        bigint,
  p_rating         int,          -- 1=모름 2=헷갈림 3=기억함
  p_easy_streak    int,
  p_interval_days  int,
  p_reviewed_at    timestamptz,
  p_next_review_at timestamptz
)
returns setof public.cards
language plpgsql security invoker set search_path = '' as $$
begin
  -- ① 카드 복습 상태 갱신 (내 카드만)
  return query
    update public.cards
       set easy_streak      = p_easy_streak,
           interval_days    = p_interval_days,
           last_reviewed_at = p_reviewed_at,
           next_review_at   = p_next_review_at
     where id = p_card_id and owner_id = p_owner_id
    returning *;
  if not found then raise exception 'CARD_NOT_FOUND'; end if; -- 없거나 남의 카드 → 아무것도 안 바뀜

  -- ② 복습 기록 한 줄 (히트맵 · 연속 학습일용)
  --    여기서 실패하면 ①도 같이 취소됨
  insert into public.review_logs (card_id, owner_id, rating, reviewed_at)
  values (p_card_id, p_owner_id, p_rating, p_reviewed_at);
end $$;

-- 앱(anon/authenticated)이 rpc로 직접 부르지 못하게, 서버(service_role)만
revoke all on function public.scenecard_review_card(uuid, bigint, int, int, int, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.scenecard_review_card(uuid, bigint, int, int, int, timestamptz, timestamptz)
  to service_role;
