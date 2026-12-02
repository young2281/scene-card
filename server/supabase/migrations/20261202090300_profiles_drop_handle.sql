-- profiles.handle 삭제 (12/2 결정: B)
-- 이유: 화면에는 name만 보여 줌. 사람 구분(내 덱인지 등)은 ownerId(uuid)로 함
--       → handle은 name과 역할이 겹치고, 아이디로 쓰려면 unique · 형식 규칙까지 필요해서 뺌
--
-- 순서가 중요: 가입 트리거가 handle에 값을 넣고 있어서, 트리거 함수를 먼저 바꾼 뒤 칸을 지움
--   (반대로 하면 칸을 지운 순간부터 새 가입이 "handle 칸 없음" 에러로 실패)

-- 1) 가입 트리거 함수: handle 없이 profiles 줄 만들기 (나머지는 profiles_auth_fields와 같음)
create or replace function public.scenecard_handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name, avatar, provider)
  values (
    new.id,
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

-- 2) handle 칸 삭제 (이 칸에 걸린 unique 제약 · 인덱스도 같이 지워짐)
alter table public.profiles drop column if exists handle;
