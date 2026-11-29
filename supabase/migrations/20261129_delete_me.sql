-- 회원 탈퇴 (2026-11-29) — 사이트 '내 정보' 화면(/quant/me)의 '회원 탈퇴' 버튼이 부른다 (app/quant/me/actions.ts).
-- Supabase → SQL Editor 에 이 파일을 통째로 붙여 넣고 Run (한 번). 다시 돌려도 같은 결과 (or replace).
--
-- 로그인한 본인 계정만 지운다 (auth.uid() — 다른 사람 id 는 받지도 않는다).
-- auth.users 한 줄을 지우면 profiles 줄은 on delete cascade 로 같이 지워지고, 구글 연결 · 로그인 세션 · 재발급 토큰도
-- Supabase 가 같이 지운다. 같은 구글 계정으로 다시 로그인하면 새 회원으로 가입된다.
-- 관리자는 여기서 못 지운다 — 사이트를 관리할 사람이 없어질 수 있어서 (지우려면 먼저 관리 › 회원 에서 회원으로 내린다).

create or replace function public.delete_me()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if exists (select 1 from public.profiles where id = me and role = 'admin') then
    raise exception 'admins cannot delete their own account here' using errcode = 'P0001', hint = 'ADMIN';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
