-- 마지막 관리자 보호: 등급 변경 · 비활성화를 DB 함수 하나씩으로 (맛집 set_foodmap_user_type · deactivate_foodmap_account와 같음)

-- 1) 등급 변경: 바뀐 줄을 돌려줌 (service의 data![0])
create or replace function public.scenecard_set_user_type(p_user_id uuid, p_user_type text)
returns setof public.profiles
language plpgsql security invoker set search_path = '' as $$
declare target public.profiles;
begin
  lock table public.profiles in share row exclusive mode;  -- 여기서부터 끝까지 한 번에 한 요청만
  if p_user_type not in ('user', 'admin') then
    raise exception 'INVALID_USER_TYPE' using errcode = '23514';
  end if;
  select * into target from public.profiles where id = p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  if not target.is_active then raise exception 'INACTIVE_USER'; end if;
  if target.user_type = 'admin' and p_user_type = 'user'
     and (select count(*) from public.profiles where user_type = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  return query
    update public.profiles set user_type = p_user_type, updated_at = now()  -- DB 함수 안이라 여기서 갱신
    where id = p_user_id returning *;
end $$;

-- 2) 비활성화 (본인 탈퇴 · 관리자 정지 공통)
create or replace function public.scenecard_deactivate_account(p_user_id uuid)
returns void
language plpgsql security invoker set search_path = '' as $$
declare target public.profiles;
begin
  lock table public.profiles in share row exclusive mode;
  select * into target from public.profiles where id = p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  if target.is_active and target.user_type = 'admin'
     and (select count(*) from public.profiles where user_type = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  update public.profiles set is_active = false, updated_at = now() where id = p_user_id;
end $$;

-- 3) ⚠️ 서버(secret 키 = service_role)만 부를 수 있게
--    Supabase는 기본적으로 anon(로그인 안 한 사람)까지 함수를 실행할 수 있음
--    안 막으면 브라우저에서 publishable 키로 rpc를 직접 불러 남의 계정을 비활성화할 수도 있음
revoke all on function public.scenecard_set_user_type(uuid, text),
                       public.scenecard_deactivate_account(uuid)
  from public, anon, authenticated;
grant execute on function public.scenecard_set_user_type(uuid, text),
                          public.scenecard_deactivate_account(uuid)
  to service_role;