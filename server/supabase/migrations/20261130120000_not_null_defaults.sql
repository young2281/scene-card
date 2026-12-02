-- database.types.ts 의 "null 없는 타입"에 DB를 맞추는 마이그레이션
-- 순서: ① 기존 행의 빈 칸 채우기 → ② DEFAULT → ③ NOT NULL
-- (① 없이 NOT NULL 을 걸면 null 이 남아 있는 행 때문에 실패함)
-- 일부러 null 허용으로 남기는 칸: decks.source_deck_id, decks.cover_url,
--   cards.source_card_id, cards.last_reviewed_at, cards.next_review_at

-- ===== decks =====
update decks set description = '' where description is null;
update decks set is_public   = false where is_public is null;
update decks set category    = '' where category is null;
update decks set card_count  = 0 where card_count is null;
update decks set created_at  = now() where created_at is null;
update decks set updated_at  = created_at where updated_at is null;

alter table decks
  alter column description set default '',      alter column description set not null,
  alter column is_public   set default false,   alter column is_public   set not null,
  alter column category    set default '',      alter column category    set not null,
  alter column card_count  set default 0,       alter column card_count  set not null,
  alter column created_at  set default now(),   alter column created_at  set not null,
  alter column updated_at  set default now(),   alter column updated_at  set not null;

-- ===== cards =====
update cards set memo          = '' where memo is null;
update cards set start_seconds = 0 where start_seconds is null;
-- EnglishCard db.js:721 과 같은 규칙: 끝 시각이 없으면 시작 + 3초
update cards set end_seconds   = start_seconds + 3 where end_seconds is null;
update cards set easy_streak   = 0 where easy_streak is null;
update cards set interval_days = 0 where interval_days is null;
update cards set created_at    = now() where created_at is null;

alter table cards
  alter column memo          set default '',    alter column memo          set not null,
  alter column start_seconds set default 0,     alter column start_seconds set not null,
                                                alter column end_seconds   set not null,
  alter column easy_streak   set default 0,     alter column easy_streak   set not null,
  alter column interval_days set default 0,     alter column interval_days set not null,
  alter column created_at    set default now(), alter column created_at    set not null;

-- ===== deck_cards =====
update deck_cards set position = 0 where position is null;
alter table deck_cards
  alter column position set default 0, alter column position set not null;

-- ===== review_logs =====
-- 누구 기록인지: owner_id 추가 → 카드 주인으로 채우기 → NOT NULL
alter table review_logs add column if not exists owner_id uuid references profiles(id) on delete cascade;
update review_logs r set owner_id = c.owner_id from cards c where r.card_id = c.id and r.owner_id is null;
alter table review_logs alter column owner_id set not null;

update review_logs set reviewed_at = now() where reviewed_at is null;
delete from review_logs where rating is null;   -- 평가 없는 기록은 의미가 없어 삭제
alter table review_logs
  alter column rating      set not null,
  alter column reviewed_at set default now(), alter column reviewed_at set not null,
  add constraint review_logs_rating_range check (rating between 1 and 3);

-- 히트맵·연속일 집계용 (내 기록을 날짜순으로)
create index if not exists review_logs_owner_reviewed_idx on review_logs (owner_id, reviewed_at);
