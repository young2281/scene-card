-- 회원 탈퇴 = 즉시 삭제 (12/9)
-- 결정: 본인 탈퇴는 계정 · 카드 · 덱 · 복습 기록을 바로 지움 (개인정보는 목적이 끝나면 지체 없이 파기)
--   관리자 정지(scenecard_deactivate_account)는 그대로 비활성화로 남김
--   남이 저장해 간 복사본은 남음 (source_*_id만 null — 20261202090000). 복사본엔 메모가 없음
--   Storage 파일(프로필 사진 · 덱 표지)은 서버(profiles.service deleteAccount)가 지움
-- ⚠️ 나영이 npx supabase db push로 실행. 실행 후 npm run types로 타입 다시 만들기

-- 1) 덱 · 카드도 주인 프로필이 지워지면 같이 지워지게 (대시보드에서 만든 FK라 규칙을 확실히 다시 걺)
alter table public.decks drop constraint if exists decks_owner_id_fkey;
alter table public.decks add constraint decks_owner_id_fkey
  foreign key (owner_id) references public.profiles(id) on delete cascade;
alter table public.cards drop constraint if exists cards_owner_id_fkey;
alter table public.cards add constraint cards_owner_id_fkey
  foreign key (owner_id) references public.profiles(id) on delete cascade;

-- 2) 탈퇴 함수: 마지막 관리자 검사 + auth 계정 삭제를 한 번에 (중간에 실패하면 아무것도 안 지워짐)
--    auth.users를 지우면 → profiles → decks · cards · review_logs · card_phrases 순서로 cascade
--    security definer: auth.users를 지우려면 함수 주인(postgres) 권한이 필요
create or replace function public.scenecard_delete_account(p_user_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare target public.profiles;
begin
  lock table public.profiles in share row exclusive mode;
  select * into target from public.profiles where id = p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  if target.user_type = 'admin'
     and (select count(*) from public.profiles where user_type = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  delete from auth.users where id = p_user_id;
end $$;

-- 3) 서버(service_role)만 부를 수 있게 (안 막으면 브라우저에서 publishable 키로 남의 계정을 지울 수 있음)
revoke all on function public.scenecard_delete_account(uuid) from public, anon, authenticated;
grant execute on function public.scenecard_delete_account(uuid) to service_role;
