-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 2/4  SECURITY (Row Level Security)
--
--  Rules:
--   • visitors (anon) can READ only what is meant to be public
--     (published projects and their details, visible skills, published
--     services/testimonials, the profile, public settings)
--   • only users listed in public.admins can WRITE anything
--   • contact messages can only be SENT (through submit_contact_message),
--     never read, by visitors
--  Hiding the dashboard is not the protection — these policies are.
-- ════════════════════════════════════════════════════════════════════════════

-- true when the signed-in user is an admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- is this project visible to the current user?
create or replace function public.can_see_project(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project and (p.is_published or public.is_admin())
  );
$$;

revoke all on function public.can_see_project(uuid) from public;
grant execute on function public.can_see_project(uuid) to anon, authenticated;

-- ── enable RLS everywhere ────────────────────────────────────────────────────

alter table public.admins                enable row level security;
alter table public.profile               enable row level security;
alter table public.social_links          enable row level security;
alter table public.categories            enable row level security;
alter table public.technologies          enable row level security;
alter table public.projects              enable row level security;
alter table public.project_categories    enable row level security;
alter table public.project_technologies  enable row level security;
alter table public.project_images        enable row level security;
alter table public.project_objectives    enable row level security;
alter table public.project_contributions enable row level security;
alter table public.project_outcomes      enable row level security;
alter table public.skills                enable row level security;
alter table public.services              enable row level security;
alter table public.testimonials          enable row level security;
alter table public.contact_messages      enable row level security;
alter table public.site_settings         enable row level security;

-- ── table privileges (RLS still applies on top) ──────────────────────────────

revoke all on all tables in schema public from anon, authenticated;

grant select on
  public.profile, public.social_links, public.categories, public.technologies,
  public.projects, public.project_categories, public.project_technologies,
  public.project_images, public.project_objectives, public.project_contributions,
  public.project_outcomes, public.skills, public.services, public.testimonials,
  public.site_settings
to anon, authenticated;

grant insert, update, delete on
  public.profile, public.social_links, public.categories, public.technologies,
  public.projects, public.project_categories, public.project_technologies,
  public.project_images, public.project_objectives, public.project_contributions,
  public.project_outcomes, public.skills, public.services, public.testimonials,
  public.site_settings
to authenticated;

-- messages: admins read/update/delete them; nobody inserts directly
grant select, update, delete on public.contact_messages to authenticated;
-- admins table: an admin can see who the admins are; changes happen in the SQL editor only
grant select on public.admins to authenticated;

-- ── policies: public read ────────────────────────────────────────────────────

create policy "public reads profile"      on public.profile      for select to anon, authenticated using (true);
create policy "public reads social links" on public.social_links for select to anon, authenticated using (is_visible or (select public.is_admin()));
create policy "public reads categories"   on public.categories   for select to anon, authenticated using (true);
create policy "public reads technologies" on public.technologies for select to anon, authenticated using (true);
create policy "public reads published projects" on public.projects for select to anon, authenticated
  using (is_published or (select public.is_admin()));

create policy "public reads project categories"    on public.project_categories    for select to anon, authenticated using (public.can_see_project(project_id));
create policy "public reads project technologies"  on public.project_technologies  for select to anon, authenticated using (public.can_see_project(project_id));
create policy "public reads project images"        on public.project_images        for select to anon, authenticated using (public.can_see_project(project_id));
create policy "public reads project objectives"    on public.project_objectives    for select to anon, authenticated using (public.can_see_project(project_id));
create policy "public reads project contributions" on public.project_contributions for select to anon, authenticated using (public.can_see_project(project_id));
create policy "public reads project outcomes"      on public.project_outcomes      for select to anon, authenticated using (public.can_see_project(project_id));

create policy "public reads visible skills"        on public.skills       for select to anon, authenticated using (is_visible or (select public.is_admin()));
create policy "public reads published services"    on public.services     for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "public reads published testimonials" on public.testimonials for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "public reads public settings"       on public.site_settings for select to anon, authenticated using (is_public or (select public.is_admin()));

-- ── policies: admin write ────────────────────────────────────────────────────

do $$
declare t text;
begin
  foreach t in array array[
    'profile', 'social_links', 'categories', 'technologies', 'projects',
    'project_categories', 'project_technologies', 'project_images',
    'project_objectives', 'project_contributions', 'project_outcomes',
    'skills', 'services', 'testimonials', 'site_settings'
  ]
  loop
    execute format('create policy "admins insert %1$s" on public.%1$I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "admins update %1$s" on public.%1$I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "admins delete %1$s" on public.%1$I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- the profile always stays a single row
create policy "nobody deletes the profile" on public.profile as restrictive for delete to authenticated using (false);

-- ── contact messages: admins only ────────────────────────────────────────────

create policy "admins read messages"   on public.contact_messages for select to authenticated using ((select public.is_admin()));
create policy "admins update messages" on public.contact_messages for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete messages" on public.contact_messages for delete to authenticated using ((select public.is_admin()));

-- ── admins table: admins can see the list, nobody can change it from the API ─

create policy "admins read admins" on public.admins for select to authenticated using ((select public.is_admin()));
