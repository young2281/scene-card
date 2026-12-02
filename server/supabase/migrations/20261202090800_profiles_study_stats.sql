-- 프로필 통계의 누적값을 profiles에 저장 (12/2 결정)
-- 이유: 별 · 연속일 · 최고 연속일은 "기록 전체"를 봐야 알 수 있음
--       → 매번 review_logs 전체를 읽지 않도록, 복습할 때마다 이 칸들을 갱신해 둠
--       히트맵 · 최근 7일 · 오늘 복습한 수는 최근 21일만 필요해서 저장하지 않고 review_logs에서 계산
-- 하루 기준: 한국 날짜 (Asia/Seoul). 서버 코드 utils/date.ts의 dayKeyKst와 같은 기준

-- 1) 칸 추가 (사용자당 숫자 3개 + 날짜 1개)
alter table public.profiles
  add column if not exists star_count       int  not null default 0, -- 지금까지 '기억함' 누른 총 횟수
  add column if not exists streak_days      int  not null default 0, -- 마지막 학습일까지 이어진 연속 학습일
  add column if not exists best_streak_days int  not null default 0, -- 최고 연속 학습일
  add column if not exists last_study_day   date;                    -- 마지막으로 복습한 날 (한국 날짜), null = 아직 없음

-- 2) 이미 쌓인 review_logs로 한 번 채우기
--    별: rating 3 개수
update public.profiles p
   set star_count = s.cnt
  from (select owner_id, count(*) as cnt from public.review_logs where rating = 3 group by owner_id) s
 where p.id = s.owner_id;

--    연속일: 복습한 날짜들을 이어진 묶음으로 나눠서 셈
--      날짜에서 순번을 빼면 이어진 날들은 같은 값이 됨 (12/1-1, 12/2-2, 12/3-3 → 모두 11/30)
with days as (
  select distinct owner_id, (reviewed_at at time zone 'Asia/Seoul')::date as d
    from public.review_logs
),
grp as (
  select owner_id, d,
         d - (row_number() over (partition by owner_id order by d))::int as g
    from days
),
runs as (
  select owner_id, g, count(*)::int as len, max(d) as last_d
    from grp group by owner_id, g
),
agg as (
  select owner_id, max(len) as best, max(last_d) as last_day
    from runs group by owner_id
)
update public.profiles p
   set best_streak_days = a.best,
       last_study_day   = a.last_day,
       streak_days      = r.len  -- 마지막 학습일이 들어 있는 묶음의 길이
  from agg a
  join runs r on r.owner_id = a.owner_id and r.last_d = a.last_day
 where p.id = a.owner_id;

-- 3) 복습 저장 함수가 누적값도 같이 갱신하도록 다시 만듦 (인자는 그대로 → 서버 코드 안 바뀜)
--    같은 함수 = 같은 트랜잭션 → 복습은 됐는데 별 · 연속일이 안 바뀌는 일이 없음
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
declare
  v_today  date := (p_reviewed_at at time zone 'Asia/Seoul')::date; -- 한국 날짜
  v_last   date;
  v_streak int;
begin
  -- ① 카드 복습 상태
  return query
    update public.cards
       set easy_streak      = p_easy_streak,
           interval_days    = p_interval_days,
           last_rating      = p_rating,
           last_reviewed_at = p_reviewed_at,
           next_review_at   = p_next_review_at
     where id = p_card_id and owner_id = p_owner_id
    returning *;
  if not found then raise exception 'CARD_NOT_FOUND'; end if;

  -- ② 복습 기록 한 줄
  insert into public.review_logs (card_id, owner_id, rating, reviewed_at)
  values (p_card_id, p_owner_id, p_rating, p_reviewed_at);

  -- ③ 누적값 (12/2 추가). for update: 동시에 두 장을 평가해도 연속일 계산이 겹치지 않게 내 프로필 줄을 잠금
  select last_study_day, streak_days into v_last, v_streak
    from public.profiles where id = p_owner_id for update;

  v_streak := case
    when v_last = v_today     then v_streak      -- 오늘 이미 복습함 → 그대로
    when v_last = v_today - 1 then v_streak + 1  -- 어제 복습함 → 이어짐
    else 1                                        -- 끊겼거나 처음 → 1일부터
  end;

  update public.profiles
     set star_count       = star_count + (case when p_rating = 3 then 1 else 0 end),
         streak_days      = v_streak,
         best_streak_days = greatest(best_streak_days, v_streak),
         last_study_day   = v_today
   where id = p_owner_id;
end $$;
-- create or replace는 기존 권한(revoke/grant)을 그대로 유지함
