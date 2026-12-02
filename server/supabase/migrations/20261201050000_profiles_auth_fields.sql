-- profiles를 맛집 앱처럼 로그인 정보까지 담도록 확장 + 가입하면 profile 자동 생성
-- (구글/네이버 등 소셜 로그인 대비: provider, avatar)

-- 1) 컬럼 추가 (전부 NOT NULL + DEFAULT → 기존 줄에도 기본값이 채워짐)
alter table public.profiles
  add column if not exists email      text        not null default '',
  add column if not exists name       text        not null default '사용자',
  add column if not exists avatar     text        not null default '',      -- 프로필 사진 URL, 없으면 ''
  add column if not exists provider   text        not null default 'email', -- email / google / ...
  add column if not exists user_type  text        not null default 'user'
    check (user_type in ('user', 'admin')),
  add column if not exists is_active  boolean     not null default true,
  add column if not exists updated_at timestamptz not null default now();

-- 2) 이미 있는 profile 중 auth 계정과 짝이 맞는 줄은 auth 정보로 채움
update public.profiles p
set email    = coalesce(u.email, ''),
    name     = left(coalesce(nullif(btrim(u.raw_user_meta_data->>'name'), ''),
                             nullif(btrim(u.raw_user_meta_data->>'full_name'), ''),
                             '사용자'), 80),
    avatar   = coalesce(u.raw_user_meta_data->>'avatar_url', ''),
    provider = coalesce(u.raw_app_meta_data->>'provider', 'email')
from auth.users u
where u.id = p.id;

-- 3) 가입(auth.users에 새 줄)하면 profiles 줄을 자동으로 만드는 트리거
--    user_type은 클라이언트가 보낸 metadata와 상관없이 항상 'user'(기본값)로 시작
create or replace function public.scenecard_handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, handle, email, name, avatar, provider)
  values (
    new.id,
    'user_' || left(replace(new.id::text, '-', ''), 8),  -- handle 규칙: 임시안, 바꿔도 됨
    coalesce(new.email, ''),
    left(coalesce(nullif(btrim(new.raw_user_meta_data->>'name'), ''),
                  nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
                  '사용자'), 80),
    coalesce(new.raw_user_meta_data->>'avatar_url', ''),
    coalesce(new.raw_app_meta_data->>'provider', 'email')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists scenecard_auth_user_created on auth.users;
create trigger scenecard_auth_user_created
  after insert on auth.users
  for each row execute function public.scenecard_handle_new_user();

-- 4) FK: profiles.id는 반드시 auth.users.id 중 하나 (짝 없는 profile 방지)
--    auth 계정이 지워지면 profile도 같이 지워짐 (on delete cascade)
--    (12/1 기존 유저·데이터를 전부 지운 뒤라 이 파일에 같이 넣음)
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles
  add constraint profiles_id_fkey
  foreign key (id) references auth.users(id) on delete cascade;

-- ※ updated_at 갱신은 decks와 같이 service에서 (트리거 X)
