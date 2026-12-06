-- 장면 둘러보기 (12/6 결정): 공개 카드를 "최신 · 인기 쪽으로 기운 랜덤" 한 줄로
-- 1) 시각 칸 2개  2) 덱 공개 시각 자동 기록  3) 피드 함수 explore_scenes
-- 반환 칸 타입은 표 칸 타입을 그대로 따라감(%type) → 표 타입과 안 맞아 생기는 오류 방지

-- 1) 카드를 덱에 넣은 때. 기존 줄은 카드 만든 시각으로 채움 (정확한 값이 없어서 가장 가까운 값)
--   서버 setDeckCards는 지우고 다시 넣는 방식이라, 다시 넣을 때 원래 값을 넘겨서 유지함
alter table public.deck_cards add column if not exists added_at timestamptz not null default now();
update public.deck_cards dc set added_at = c.created_at from public.cards c where c.id = dc.card_id;

-- 덱을 공개로 바꾼 때. 지금 공개된 덱은 마지막 수정 시각으로 채움
alter table public.decks add column if not exists published_at timestamptz;
update public.decks set published_at = updated_at where is_public and published_at is null;

-- 2) 비공개 → 공개로 바뀌는 순간 published_at = now() (다시 비공개 → 공개하면 새로 공개된 것으로 봄)
create or replace function public.set_deck_published_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.is_public and (tg_op = 'INSERT' or not old.is_public) then
    new.published_at := now();
  end if;
  return new;
end $$;

drop trigger if exists decks_published_at on public.decks;
create trigger decks_published_at
  before insert or update of is_public on public.decks
  for each row execute function public.set_deck_published_at();

-- 3) 피드 함수. 같은 seed · at이면 항상 같은 순서 → offset으로 이어 받아도 안 흔들림
--   p_seed: 난수 씨앗 (새로고침마다 새로) · p_at: 첫 요청 시각 (그 뒤 공개된 카드는 이번 스크롤에서 제외)
--   p_viewer: 로그인한 사람 (내 카드 빼기, 로그아웃이면 null) · p_k: 랜덤 세기 (0 완전 랜덤 ~ 3 거의 점수순)
create or replace function public.explore_scenes(
  p_seed text,
  p_at timestamptz,
  p_viewer uuid default null,
  p_category public.decks.category%type default null,
  p_offset int default 0,
  p_limit int default 12,
  p_k float8 default 1
)
returns table (
  card_id public.cards.id%type,
  deck_id public.decks.id%type,
  video_id public.cards.video_id%type,
  original public.cards.original%type,
  start_seconds public.cards.start_seconds%type,
  end_seconds public.cards.end_seconds%type,
  deck_title public.decks.title%type,
  owner_name public.profiles.name%type,
  owner_avatar public.profiles.avatar%type
)
language sql stable set search_path = public as $$
  with links as ( -- 1단계 후보: 공개 원본 덱의 카드 (저장한 복사본 · 내 덱 제외)
    select dc.card_id, dc.deck_id, d.save_count as deck_saves,
           greatest(dc.added_at, d.published_at) as shown_at -- "공개 덱에 들어간 때" = 둘 중 늦은 쪽
    from deck_cards dc
    join decks d on d.id = dc.deck_id
    where d.is_public and not d.is_saved
      and greatest(dc.added_at, d.published_at) <= p_at
      and (p_category is null or d.category = p_category)
      and (p_viewer is null or d.owner_id <> p_viewer)
  ),
  one_each as ( -- 한 카드는 한 번만, 여러 공개 덱에 있으면 저장 많은 덱으로
    select distinct on (l.card_id) l.* from links l
    order by l.card_id, l.deck_saves desc, l.deck_id
  ),
  weekly as ( -- 최근 7일 카드 저장 수
    select e.card_id, count(*) as n
    from card_save_events e
    where e.created_at > p_at - interval '7 days' and e.created_at <= p_at
    group by e.card_id
  ),
  weighted as ( -- 2단계 무게 = (1 + 주간×3 + 전체) ÷ (1 + 공개된 지 며칠)
    select o.card_id, o.deck_id,
      (1 + coalesce(w.n, 0) * 3 + c.save_count)::float8
        / (1 + greatest(extract(epoch from (p_at - o.shown_at)), 0) / 86400.0) as base,
      -- 난수 0~1 = hash(카드 id + seed). 같은 seed면 항상 같은 값
      ((('x' || substr(md5(o.card_id::text || ':' || p_seed), 1, 8))::bit(32)::bigint) + 0.5)
        / 4294967296.0 as u
    from one_each o
    join cards c on c.id = o.card_id
    left join weekly w on w.card_id = o.card_id
  ),
  ranked as ( -- 3단계 다양성: 덱 안 순번 (덱 안 순서도 난수로 → 매번 다른 카드가 대표)
    select wt.*, row_number() over (partition by wt.deck_id order by wt.u desc) - 1 as nth
    from weighted wt
  )
  -- 4단계 무작위 뽑기: 키 = ln(난수) ÷ 무게^k → 큰 순 (u^(1/무게)와 순서가 같고, 무게가 아주 작아도 0으로 뭉개지지 않음)
  select c.id, r.deck_id, c.video_id, c.original, c.start_seconds, c.end_seconds,
         d.title, p.name, p.avatar
  from ranked r
  join cards c on c.id = r.card_id
  join decks d on d.id = r.deck_id
  left join profiles p on p.id = d.owner_id
  order by ln(r.u) / power(r.base * power(0.5, r.nth), p_k) desc, c.id -- c.id: 혹시 같아도 순서 고정
  offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 48)
$$;

-- 서버(secret 키)만 부르게: 브라우저 키로는 못 부름
revoke execute on function public.explore_scenes from public, anon, authenticated;

-- 후보 찾기 · 주간 저장 세기용 인덱스
create index if not exists deck_cards_deck_idx on public.deck_cards (deck_id);
create index if not exists card_save_events_card_time_idx on public.card_save_events (card_id, created_at);
