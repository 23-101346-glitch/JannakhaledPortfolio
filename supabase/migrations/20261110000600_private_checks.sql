-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 6  PRIVATE CHECKS
--  Supabase's security advisor flags SECURITY DEFINER functions that the API can
--  call directly. The privileged checks move to a `private` schema (not exposed
--  by the REST API); public.is_admin() / public.can_see_project() become plain
--  SECURITY INVOKER wrappers, so every policy and function keeps working.
-- ════════════════════════════════════════════════════════════════════════════

-- The privileged checks live in a `private` schema, which the REST API does not expose
-- (so nobody can call them directly). Thin SECURITY INVOKER wrappers in `public` are what
-- the policies, functions and the dashboard use.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- true when the signed-in user is an admin
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

-- is this project visible to the current user?
create or replace function private.can_see_project(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project and (p.is_published or private.is_admin())
  );
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.can_see_project(uuid) from public;
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.can_see_project(uuid) to anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_admin();
$$;

create or replace function public.can_see_project(p_project uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.can_see_project(p_project);
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.can_see_project(uuid) from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.can_see_project(uuid) to anon, authenticated;
