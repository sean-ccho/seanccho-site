-- 가입 승인 (2026-11-29, 사용자: "가입을 나의 수락이 있어야 가입이 되는거로" · 알림은 "gmail 로")
-- Supabase → SQL Editor 에 이 파일을 통째로 붙여 넣고 Run (한 번). 다시 돌려도 같은 결과.
-- 20261120_profiles_roles.sql · 20261129_delete_me.sql 다음에 돌린다.
--
-- 등급 = 'pending'(승인 대기) | 'user'(회원) | 'admin'(관리자). 새로 구글 로그인한 사람은 'pending' —
-- 사이트(proxy.ts)가 '승인 대기' 화면만 보여 준다. 관리 › 회원 에서 승인하면 'user', 거절하면 계정을 지운다.
-- 이미 있는 회원 · 관리자는 그대로 (기본값만 바뀐다).

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('pending', 'user', 'admin'));
alter table public.profiles alter column role set default 'pending';

-- 가입 신청 알림 메일을 보냈나 — 같은 사람이 여러 번 로그인해도 메일은 한 번만.
alter table public.profiles add column if not exists signup_notified_at timestamptz;

-- 알림 보낼 차례인가 (사이트 /auth/callback 이 로그인 직후 그 사람의 세션으로 부른다).
-- 승인 대기이고 아직 안 보냈으면 지금 시각을 적고 true — 동시에 두 번 불려도 한 번만 true (update 한 줄).
create or replace function public.claim_signup_notice()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.profiles
     set signup_notified_at = now()
   where id = (select auth.uid()) and role = 'pending' and signup_notified_at is null;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke execute on function public.claim_signup_notice() from public, anon;
grant execute on function public.claim_signup_notice() to authenticated;

-- 가입 거절 = 그 계정 지우기 (관리 › 회원 의 '거절'). 관리자만 부를 수 있고, 관리자 계정은 못 지운다.
-- auth.users 를 지우면 profiles 줄 · 구글 연결 · 로그인 세션이 같이 지워진다.
create or replace function public.admin_delete_user(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = target and role = 'admin') then
    raise exception 'cannot delete an admin account' using errcode = 'P0001', hint = 'ADMIN';
  end if;
  delete from auth.users where id = target;
end;
$$;

revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;
