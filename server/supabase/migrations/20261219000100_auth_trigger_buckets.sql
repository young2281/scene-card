-- 20261219000100_auth_trigger_buckets.sql — public 덤프에 안 들어가는 것 (12/19)
-- 운영 DB에는 이미 있음 → 운영에선 migration repair로 "적용됨" 표시만 하고 실행 안 함
-- 테스트 DB처럼 빈 프로젝트에 db push 할 때만 실제로 실행됨

-- 1) 가입(auth.users에 새 줄)하면 profiles 줄 자동 생성
--    함수 scenecard_handle_new_user()는 baseline에 있음, 트리거는 auth 스키마라 덤프에서 빠짐
--    (원래 정의: 옛 20261201050000_profiles_auth_fields.sql)
drop trigger if exists scenecard_auth_user_created on auth.users;
create trigger scenecard_auth_user_created
  after insert on auth.users
  for each row execute function public.scenecard_handle_new_user();

-- 2) 이미지 버킷 (이름은 서버 코드 COVER_BUCKET · AVATAR_BUCKET 그대로, getPublicUrl을 쓰니 public)
--    크기(2mb) · 형식(jpeg/png/webp) 제한은 서버 라우트(decks.routes · profiles.routes)가 함
insert into storage.buckets (id, name, public) values
  ('Deck Cover', 'Deck Cover', true),
  ('Avatar', 'Avatar', true)
on conflict (id) do nothing;
