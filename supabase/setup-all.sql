-- Janna portfolio — COMPLETE SETUP (generated: migrations + seed). Paste into Supabase → SQL Editor → Run, once, on a new project.

-- ▼▼▼ 20261110000100_schema.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 1/4  SCHEMA
--  Tables, relationships, constraints (input validation lives in the database
--  too, not only in the forms) and updated_at triggers.
--  Run order: schema → security → storage → api  (then seed.sql)
-- ════════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── helpers ──────────────────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- trims text columns so "  Website 1  " and "Website 1" never both exist
create or replace function public.trim_text(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(value, '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g')), '');
$$;

-- reusable checks
create or replace function public.is_slug(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(value) <= 80;
$$;

create or replace function public.is_http_url(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value is null or (value ~* '^https?://[^\s<>"]+$' and char_length(value) <= 500);
$$;

-- a site-relative path ("/placeholders/website-1.jpg") or an http(s) url
create or replace function public.is_media_url(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value is null
      or (value ~ '^/[A-Za-z0-9._/-]+$' and char_length(value) <= 300)
      or public.is_http_url(value);
$$;

create or replace function public.is_storage_path(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value is null or (value ~ '^[a-z0-9-]+(/[A-Za-z0-9._-]+)+$' and value !~ '\.\.' and char_length(value) <= 300);
$$;

create or replace function public.is_hex_color(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value is null or value ~* '^#[0-9a-f]{6}$';
$$;

-- ── admins ───────────────────────────────────────────────────────────────────
-- Only users listed here can change anything. Signing up is NOT enough.

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

-- ── profile (one row) ────────────────────────────────────────────────────────

create table public.profile (
  id           smallint primary key default 1 check (id = 1),
  full_name    text not null default 'Your name' check (char_length(full_name) between 1 and 80),
  role_title   text check (char_length(role_title) <= 120),
  headline     text check (char_length(headline) <= 240),
  short_bio    text check (char_length(short_bio) <= 600),
  bio          text check (char_length(bio) <= 6000),
  location     text check (char_length(location) <= 120),
  email        text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone        text check (char_length(phone) <= 40),
  availability text check (char_length(availability) <= 160),
  avatar_path  text check (public.is_storage_path(avatar_path)),
  avatar_url   text check (public.is_media_url(avatar_url)),
  resume_url   text check (public.is_media_url(resume_url)),
  updated_at   timestamptz not null default now()
);

create table public.social_links (
  id         uuid primary key default gen_random_uuid(),
  label      text not null check (char_length(label) between 1 and 40),
  url        text not null check (public.is_http_url(url)),
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── taxonomy ─────────────────────────────────────────────────────────────────

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 1 and 60),
  slug        text not null unique check (public.is_slug(slug)),
  description text check (char_length(description) <= 400),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- tools & technologies (Figma, React, Blender…) — also feed the toolbox section
create table public.technologies (
  id              uuid primary key default gen_random_uuid(),
  name            text not null unique check (char_length(name) between 1 and 60),
  slug            text not null unique check (public.is_slug(slug)),
  kind            text not null default 'tool' check (kind in ('tool', 'language', 'framework', 'software', 'other')),
  category_label  text check (char_length(category_label) <= 60),
  icon            text not null default 'design' check (icon in ('design', 'code', '3d', 'vector', 'markup', 'style', 'script', 'components')),
  accent          text not null default '#dff36b' check (public.is_hex_color(accent)),
  logo_path       text check (public.is_storage_path(logo_path)),
  logo_url        text check (public.is_media_url(logo_url)),
  level           smallint check (level between 1 and 5),
  show_in_toolbox boolean not null default true,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── projects ─────────────────────────────────────────────────────────────────

create table public.projects (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(title) between 1 and 120),
  slug           text not null unique check (public.is_slug(slug)),
  summary        text check (char_length(summary) <= 280),           -- one line on cards
  headline       text check (char_length(headline) <= 160),          -- handwritten line on the case study
  description    text check (char_length(description) <= 10000),     -- overview
  problem        text check (char_length(problem) <= 6000),          -- the challenge / question
  process        text check (char_length(process) <= 10000),         -- design process write-up
  role           text check (char_length(role) <= 160),
  client         text check (char_length(client) <= 120),
  start_date     date,
  end_date       date,
  is_published   boolean not null default false,
  is_featured    boolean not null default false,
  is_placeholder boolean not null default false,                     -- sample content, replace me
  sort_order     integer not null default 0,
  thumbnail_path text check (public.is_storage_path(thumbnail_path)),
  thumbnail_url  text check (public.is_media_url(thumbnail_url)),
  thumbnail_alt  text check (char_length(thumbnail_alt) <= 200),
  theme          jsonb not null default '{}'::jsonb check (jsonb_typeof(theme) = 'object'),
  intro_style    text not null default 'default' check (intro_style in ('default', 'blur', 'flashlight', 'ticker', 'bounce')),
  live_url       text check (public.is_http_url(live_url)),
  prototype_url  text check (public.is_http_url(prototype_url)),
  repo_url       text check (public.is_http_url(repo_url)),
  published_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint projects_dates check (end_date is null or start_date is null or end_date >= start_date)
);

create index projects_listing_idx on public.projects (is_published, sort_order);

create table public.project_categories (
  project_id  uuid not null references public.projects (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  primary key (project_id, category_id)
);
create index project_categories_category_idx on public.project_categories (category_id);

create table public.project_technologies (
  project_id    uuid not null references public.projects (id) on delete cascade,
  technology_id uuid not null references public.technologies (id) on delete cascade,
  primary key (project_id, technology_id)
);
create index project_technologies_tech_idx on public.project_technologies (technology_id);

-- gallery, wireframes, final UI screens, process shots
create table public.project_images (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  kind         text not null default 'gallery' check (kind in ('gallery', 'wireframe', 'final_ui', 'process')),
  storage_path text check (public.is_storage_path(storage_path)),
  url          text check (public.is_media_url(url)),
  alt          text check (char_length(alt) <= 200),
  caption      text check (char_length(caption) <= 300),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  constraint project_images_source check (storage_path is not null or url is not null)
);
create index project_images_project_idx on public.project_images (project_id, sort_order);

create table public.project_objectives (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  sort_order integer not null default 0
);
create index project_objectives_project_idx on public.project_objectives (project_id, sort_order);

-- my role and what I contributed
create table public.project_contributions (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  sort_order integer not null default 0
);
create index project_contributions_project_idx on public.project_contributions (project_id, sort_order);

-- outcomes and deliverables
create table public.project_outcomes (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind       text not null default 'outcome' check (kind in ('outcome', 'deliverable')),
  title      text not null check (char_length(title) between 1 and 160),
  body       text check (char_length(body) <= 1000),
  sort_order integer not null default 0
);
create index project_outcomes_project_idx on public.project_outcomes (project_id, kind, sort_order);

-- ── about ────────────────────────────────────────────────────────────────────

create table public.skills (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(name) between 1 and 60),
  group_name text check (char_length(group_name) <= 60),
  level      smallint check (level between 1 and 5),
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.services (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 80),
  description  text check (char_length(description) <= 600),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.testimonials (
  id           uuid primary key default gen_random_uuid(),
  author_name  text not null check (char_length(author_name) between 1 and 80),
  author_role  text check (char_length(author_role) <= 120),
  company      text check (char_length(company) <= 120),
  quote        text not null check (char_length(quote) between 1 and 1200),
  avatar_path  text check (public.is_storage_path(avatar_path)),
  project_id   uuid references public.projects (id) on delete set null,
  is_published boolean not null default false,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── contact ──────────────────────────────────────────────────────────────────

create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 100),
  email      text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  subject    text check (char_length(subject) <= 160),
  topics     text[] not null default '{}' check (cardinality(topics) <= 10),
  message    text not null check (char_length(message) between 1 and 5000),
  status     text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contact_messages_status_idx on public.contact_messages (status, created_at desc);
create index contact_messages_email_idx on public.contact_messages (lower(email), created_at desc);

-- ── settings (key → json value) ──────────────────────────────────────────────

create table public.site_settings (
  key        text primary key check (key ~ '^[a-z0-9_]{1,60}$'),
  value      jsonb not null,
  is_public  boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ── updated_at triggers ──────────────────────────────────────────────────────

do $$
declare t text;
begin
  foreach t in array array['profile', 'social_links', 'categories', 'technologies', 'projects', 'skills', 'services', 'testimonials', 'contact_messages', 'site_settings']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
  end loop;
end $$;

-- published_at is stamped the first time a project goes public
create or replace function public.stamp_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_published and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end;
$$;

create trigger projects_published_at before insert or update on public.projects
for each row execute function public.stamp_published_at();

-- tidy whitespace on the main text fields
create or replace function public.tidy_project()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.title = public.trim_text(new.title);
  new.summary = public.trim_text(new.summary);
  new.headline = public.trim_text(new.headline);
  new.role = public.trim_text(new.role);
  new.client = public.trim_text(new.client);
  return new;
end;
$$;

create trigger projects_tidy before insert or update on public.projects
for each row execute function public.tidy_project();


-- ▼▼▼ 20261110000200_security.sql ▼▼▼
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


-- ▼▼▼ 20261110000300_storage.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 3/4  STORAGE
--
--  One public bucket, "portfolio", organised by folder:
--
--    projects/<project-id>/thumbnail/<file>   project covers
--    projects/<project-id>/gallery/<file>     gallery, wireframes, final UI…
--    profile/<file>                           your picture, CV
--    technologies/<file>                      tool logos
--    testimonials/<file>                      testimonial avatars
--    media/<file>                             anything else
--
--  Anyone can VIEW a file through its public URL (that is how the site shows
--  images). Only admins can list, upload, replace or delete files.
-- ════════════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio',
  'portfolio',
  true,
  10485760, -- 10 MB per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml', 'application/pdf']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- only the known top-level folders are allowed
create or replace function public.is_portfolio_folder(object_name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (storage.foldername(object_name))[1] in ('projects', 'profile', 'technologies', 'testimonials', 'media')
     and object_name !~ '\.\.';
$$;

create policy "admins list portfolio files"
on storage.objects for select to authenticated
using (bucket_id = 'portfolio' and (select public.is_admin()));

create policy "admins upload portfolio files"
on storage.objects for insert to authenticated
with check (bucket_id = 'portfolio' and (select public.is_admin()) and public.is_portfolio_folder(name));

create policy "admins replace portfolio files"
on storage.objects for update to authenticated
using (bucket_id = 'portfolio' and (select public.is_admin()))
with check (bucket_id = 'portfolio' and (select public.is_admin()) and public.is_portfolio_folder(name));

create policy "admins delete portfolio files"
on storage.objects for delete to authenticated
using (bucket_id = 'portfolio' and (select public.is_admin()));


-- ▼▼▼ 20261110000400_api.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 4/4  API FUNCTIONS (called as /rest/v1/rpc/<name>)
--
--  Every table is also available through the normal REST API
--  (/rest/v1/<table>) with the same security rules. These functions add:
--    portfolio_projects()      all PUBLISHED projects with their details, one call
--    get_project(slug)         one project with its details (drafts only for admins = preview)
--    submit_contact_message()  the contact form (validated + rate limited)
--    save_project(jsonb)       admin: create/update a project and its lists in one transaction
--    reorder_rows(table, ids)  admin: drag-and-drop ordering
--    admin_dashboard_stats()   admin: numbers for the dashboard
-- ════════════════════════════════════════════════════════════════════════════

-- a project row + everything attached to it, as json (RLS applies: SECURITY INVOKER)
create or replace function public.project_json(p public.projects)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p)
    || jsonb_build_object(
      'categories', coalesce((
        select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug) order by c.sort_order, c.name)
        from public.project_categories pc join public.categories c on c.id = pc.category_id
        where pc.project_id = p.id), '[]'::jsonb),
      'technologies', coalesce((
        select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'accent', t.accent, 'icon', t.icon,
                                            'logo_path', t.logo_path, 'logo_url', t.logo_url) order by t.sort_order, t.name)
        from public.project_technologies pt join public.technologies t on t.id = pt.technology_id
        where pt.project_id = p.id), '[]'::jsonb),
      'images', coalesce((
        select jsonb_agg(to_jsonb(i) order by i.sort_order, i.created_at)
        from public.project_images i where i.project_id = p.id), '[]'::jsonb),
      'objectives', coalesce((
        select jsonb_agg(jsonb_build_object('id', o.id, 'body', o.body) order by o.sort_order)
        from public.project_objectives o where o.project_id = p.id), '[]'::jsonb),
      'contributions', coalesce((
        select jsonb_agg(jsonb_build_object('id', o.id, 'body', o.body) order by o.sort_order)
        from public.project_contributions o where o.project_id = p.id), '[]'::jsonb),
      'outcomes', coalesce((
        select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'title', o.title, 'body', o.body) order by o.kind, o.sort_order)
        from public.project_outcomes o where o.project_id = p.id), '[]'::jsonb)
    );
$$;

create or replace function public.portfolio_projects()
returns jsonb
language sql
stable
set search_path = ''
as $$
  -- published only, even for a signed-in admin, so the public site always shows what visitors see
  select coalesce(jsonb_agg(public.project_json(p) order by p.sort_order, p.created_at), '[]'::jsonb)
  from public.projects p
  where p.is_published;
$$;

create or replace function public.get_project(p_slug text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  -- RLS already hides drafts from visitors; this makes the intent explicit (admins may preview drafts)
  select public.project_json(p) from public.projects p
  where p.slug = p_slug and (p.is_published or public.is_admin());
$$;

-- ── contact form ─────────────────────────────────────────────────────────────

create or replace function public.submit_contact_message(
  p_name text,
  p_email text,
  p_message text,
  p_subject text default null,
  p_topics text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := public.trim_text(p_name);
  v_email text := lower(public.trim_text(p_email));
  v_message text := public.trim_text(p_message);
  v_subject text := public.trim_text(p_subject);
  v_topics text[];
  v_id uuid;
begin
  if v_name is null or char_length(v_name) > 100 then
    raise exception 'Please add your name (up to 100 characters).' using errcode = '22023';
  end if;
  if v_email is null or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then
    raise exception 'Please add a valid email address.' using errcode = '22023';
  end if;
  if v_message is null or char_length(v_message) > 5000 then
    raise exception 'Please write a message (up to 5000 characters).' using errcode = '22023';
  end if;
  if v_subject is not null and char_length(v_subject) > 160 then
    raise exception 'The subject is too long.' using errcode = '22023';
  end if;

  select coalesce(array_agg(t), '{}') into v_topics
  from (select distinct left(public.trim_text(x), 40) as t from unnest(coalesce(p_topics, '{}')) as x limit 10) s
  where t is not null;

  -- rate limits: 3 messages per address per 10 minutes, 30 per hour overall
  if (select count(*) from public.contact_messages m
      where lower(m.email) = v_email and m.created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'You have sent a few messages already — please wait a little before sending another.' using errcode = '53400';
  end if;
  if (select count(*) from public.contact_messages m where m.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'The inbox is busy right now — please try again later.' using errcode = '53400';
  end if;

  insert into public.contact_messages (name, email, subject, topics, message)
  values (v_name, v_email, v_subject, v_topics, v_message)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_contact_message(text, text, text, text, text[]) from public;
grant execute on function public.submit_contact_message(text, text, text, text, text[]) to anon, authenticated;

-- ── admin: save a whole project at once ──────────────────────────────────────
--  payload: the project fields + optional arrays
--    category_ids, technology_ids  (uuid[])
--    objectives, contributions     ([{ body }])
--    outcomes                      ([{ kind, title, body }])
--  Arrays that are present replace what is stored; missing arrays are left alone.

create or replace function public.save_project(payload jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
  v_row public.projects;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change projects.' using errcode = '42501';
  end if;

  v_row := jsonb_populate_record(null::public.projects, payload);

  if v_id is null then
    insert into public.projects (
      title, slug, summary, headline, description, problem, process, role, client,
      start_date, end_date, is_published, is_featured, is_placeholder, sort_order,
      thumbnail_path, thumbnail_url, thumbnail_alt, theme, intro_style,
      live_url, prototype_url, repo_url
    ) values (
      v_row.title, v_row.slug, v_row.summary, v_row.headline, v_row.description, v_row.problem, v_row.process, v_row.role, v_row.client,
      v_row.start_date, v_row.end_date, coalesce(v_row.is_published, false), coalesce(v_row.is_featured, false),
      coalesce(v_row.is_placeholder, false),
      coalesce(v_row.sort_order, (select coalesce(max(sort_order), 0) + 1 from public.projects)),
      v_row.thumbnail_path, v_row.thumbnail_url, v_row.thumbnail_alt, coalesce(v_row.theme, '{}'::jsonb),
      coalesce(v_row.intro_style, 'default'), v_row.live_url, v_row.prototype_url, v_row.repo_url
    )
    returning id into v_id;
  else
    update public.projects set
      title = v_row.title, slug = v_row.slug, summary = v_row.summary, headline = v_row.headline,
      description = v_row.description, problem = v_row.problem, process = v_row.process,
      role = v_row.role, client = v_row.client, start_date = v_row.start_date, end_date = v_row.end_date,
      is_published = coalesce(v_row.is_published, false), is_featured = coalesce(v_row.is_featured, false),
      is_placeholder = coalesce(v_row.is_placeholder, false),
      sort_order = coalesce(v_row.sort_order, sort_order),
      thumbnail_path = v_row.thumbnail_path, thumbnail_url = v_row.thumbnail_url, thumbnail_alt = v_row.thumbnail_alt,
      theme = coalesce(v_row.theme, '{}'::jsonb), intro_style = coalesce(v_row.intro_style, 'default'),
      live_url = v_row.live_url, prototype_url = v_row.prototype_url, repo_url = v_row.repo_url
    where id = v_id;
    if not found then
      raise exception 'Project not found.' using errcode = 'P0002';
    end if;
  end if;

  if payload ? 'category_ids' then
    delete from public.project_categories where project_id = v_id;
    insert into public.project_categories (project_id, category_id)
    select v_id, x::uuid from jsonb_array_elements_text(payload -> 'category_ids') as x
    on conflict do nothing;
  end if;

  if payload ? 'technology_ids' then
    delete from public.project_technologies where project_id = v_id;
    insert into public.project_technologies (project_id, technology_id)
    select v_id, x::uuid from jsonb_array_elements_text(payload -> 'technology_ids') as x
    on conflict do nothing;
  end if;

  if payload ? 'objectives' then
    delete from public.project_objectives where project_id = v_id;
    insert into public.project_objectives (project_id, body, sort_order)
    select v_id, public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'objectives') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'body') is not null;
  end if;

  if payload ? 'contributions' then
    delete from public.project_contributions where project_id = v_id;
    insert into public.project_contributions (project_id, body, sort_order)
    select v_id, public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'contributions') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'body') is not null;
  end if;

  if payload ? 'outcomes' then
    delete from public.project_outcomes where project_id = v_id;
    insert into public.project_outcomes (project_id, kind, title, body, sort_order)
    select v_id, coalesce(e ->> 'kind', 'outcome'), public.trim_text(e ->> 'title'), public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'outcomes') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'title') is not null;
  end if;

  return v_id;
end;
$$;

revoke all on function public.save_project(jsonb) from public;
grant execute on function public.save_project(jsonb) to authenticated;

-- ── admin: reorder rows of a list ────────────────────────────────────────────

create or replace function public.reorder_rows(p_table text, p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can reorder.' using errcode = '42501';
  end if;
  if p_table not in ('projects', 'categories', 'technologies', 'skills', 'services', 'testimonials', 'social_links', 'project_images') then
    raise exception 'This list cannot be reordered.' using errcode = '22023';
  end if;
  execute format(
    'update public.%I t set sort_order = o.ord - 1 from unnest($1) with ordinality as o(id, ord) where t.id = o.id',
    p_table
  ) using p_ids;
end;
$$;

revoke all on function public.reorder_rows(text, uuid[]) from public;
grant execute on function public.reorder_rows(text, uuid[]) to authenticated;

-- ── admin: dashboard numbers ─────────────────────────────────────────────────

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can see the dashboard.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'projects',          (select count(*) from public.projects),
    'published',         (select count(*) from public.projects where is_published),
    'featured',          (select count(*) from public.projects where is_featured),
    'placeholders',      (select count(*) from public.projects where is_placeholder),
    'drafts',            (select count(*) from public.projects where not is_published),
    'categories',        (select count(*) from public.categories),
    'technologies',      (select count(*) from public.technologies),
    'skills',            (select count(*) from public.skills),
    'services',          (select count(*) from public.services),
    'testimonials',      (select count(*) from public.testimonials),
    'messages_new',      (select count(*) from public.contact_messages where status = 'new'),
    'messages_total',    (select count(*) from public.contact_messages)
  );
end;
$$;

revoke all on function public.admin_dashboard_stats() from public;
grant execute on function public.admin_dashboard_stats() to authenticated;

grant execute on function public.portfolio_projects() to anon, authenticated;
grant execute on function public.get_project(text) to anon, authenticated;
grant execute on function public.project_json(public.projects) to anon, authenticated;

-- Supabase grants new functions to anon by default; take the admin-only ones back explicitly
revoke execute on function public.save_project(jsonb) from anon;
revoke execute on function public.reorder_rows(text, uuid[]) from anon;
revoke execute on function public.admin_dashboard_stats() from anon;


-- ▼▼▼ 20261110000500_realtime.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 5/5  LIVE NOTIFICATIONS (optional but recommended)
--  Lets the admin dashboard hear about new contact messages the moment they
--  arrive. Realtime respects Row Level Security, so only admins receive them.
-- ════════════════════════════════════════════════════════════════════════════

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'contact_messages'
     ) then
    alter publication supabase_realtime add table public.contact_messages;
  end if;
end $$;


-- ▼▼▼ 20261110000600_private_checks.sql ▼▼▼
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


-- ▼▼▼ 20261110000700_admin_model.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 7  ADMIN DASHBOARD DATA MODEL (Week 6 brief)
--
--   • Tools: `technologies` → `tools`, `project_technologies` → `project_tools`
--     (junction table for the many-to-many Projects ↔ Tools)
--   • Each project belongs to ONE category: projects.category_id → categories.id
--     (one category has many projects). Deleting a category keeps its projects
--     and sets their category to NULL ("Uncategorised").
--   • Admins manage projects and messages:
--       projects.created_by / updated_by        → admins.user_id
--       contact_messages.handled_by (+ handled_at) → admins.user_id
--     filled in automatically by triggers from the signed-in admin.
--   • Storage folder for tool logos: technologies/ → tools/
-- ════════════════════════════════════════════════════════════════════════════

-- ── Admin account information ───────────────────────────────────────────────

alter table public.admins add column if not exists display_name text check (char_length(display_name) <= 80);

-- ── Tools ───────────────────────────────────────────────────────────────────

alter table public.technologies rename to tools;
alter table public.project_technologies rename to project_tools;
alter table public.project_tools rename column technology_id to tool_id;
alter index if exists public.project_technologies_tech_idx rename to project_tools_tool_idx;
alter trigger technologies_updated_at on public.tools rename to tools_updated_at;

alter policy "public reads technologies" on public.tools rename to "public reads tools";
alter policy "admins insert technologies" on public.tools rename to "admins insert tools";
alter policy "admins update technologies" on public.tools rename to "admins update tools";
alter policy "admins delete technologies" on public.tools rename to "admins delete tools";
alter policy "public reads project technologies" on public.project_tools rename to "public reads project tools";
alter policy "admins insert project_technologies" on public.project_tools rename to "admins insert project_tools";
alter policy "admins update project_technologies" on public.project_tools rename to "admins update project_tools";
alter policy "admins delete project_technologies" on public.project_tools rename to "admins delete project_tools";

-- logos move to the tools/ folder (existing paths are rewritten; files uploaded later go there)
update public.tools set logo_path = regexp_replace(logo_path, '^technologies/', 'tools/') where logo_path like 'technologies/%';

create or replace function public.is_portfolio_folder(object_name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (storage.foldername(object_name))[1] in ('projects', 'profile', 'tools', 'testimonials', 'media')
     and object_name !~ '\.\.';
$$;

-- ── One category per project ────────────────────────────────────────────────

alter table public.projects add column category_id uuid references public.categories (id) on delete set null;
create index projects_category_idx on public.projects (category_id);

-- keep each project's first category (by category order) from the old many-to-many table
update public.projects p
set category_id = (
  select pc.category_id
  from public.project_categories pc join public.categories c on c.id = pc.category_id
  where pc.project_id = p.id
  order by c.sort_order, c.name
  limit 1
);

drop table public.project_categories;

-- ── Which admin created / last edited a project ─────────────────────────────

alter table public.projects
  add column created_by uuid references public.admins (user_id) on delete set null,
  add column updated_by uuid references public.admins (user_id) on delete set null;
create index projects_created_by_idx on public.projects (created_by);
create index projects_updated_by_idx on public.projects (updated_by);

create or replace function public.stamp_project_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is not null and (select public.is_admin()) then
    if tg_op = 'INSERT' then
      new.created_by := coalesce(new.created_by, v_uid);
    end if;
    new.updated_by := v_uid;
  end if;
  return new;
end;
$$;

create trigger projects_admin_stamp before insert or update on public.projects
for each row execute function public.stamp_project_admin();

-- ── Which admin handled a contact message ───────────────────────────────────

alter table public.contact_messages
  add column handled_by uuid references public.admins (user_id) on delete set null,
  add column handled_at timestamptz;
create index contact_messages_handled_by_idx on public.contact_messages (handled_by);

create or replace function public.stamp_message_handler()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if new.status is distinct from old.status and v_uid is not null and (select public.is_admin()) then
    new.handled_by := v_uid;
    new.handled_at := now();
  end if;
  return new;
end;
$$;

create trigger contact_messages_handler before update on public.contact_messages
for each row execute function public.stamp_message_handler();

-- admins can see who the other admins are (for "edited by" / "handled by")
-- (policy "admins read admins" already allows this)

-- ── API functions, updated for the new model ────────────────────────────────

create or replace function public.project_json(p public.projects)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select (to_jsonb(p) - 'created_by' - 'updated_by')
    || jsonb_build_object(
      'category', (
        select jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug)
        from public.categories c where c.id = p.category_id),
      'tools', coalesce((
        select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'accent', t.accent, 'icon', t.icon,
                                            'logo_path', t.logo_path, 'logo_url', t.logo_url) order by t.sort_order, t.name)
        from public.project_tools pt join public.tools t on t.id = pt.tool_id
        where pt.project_id = p.id), '[]'::jsonb),
      'images', coalesce((
        select jsonb_agg(to_jsonb(i) order by i.sort_order, i.created_at)
        from public.project_images i where i.project_id = p.id), '[]'::jsonb),
      'objectives', coalesce((
        select jsonb_agg(jsonb_build_object('id', o.id, 'body', o.body) order by o.sort_order)
        from public.project_objectives o where o.project_id = p.id), '[]'::jsonb),
      'contributions', coalesce((
        select jsonb_agg(jsonb_build_object('id', o.id, 'body', o.body) order by o.sort_order)
        from public.project_contributions o where o.project_id = p.id), '[]'::jsonb),
      'outcomes', coalesce((
        select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'title', o.title, 'body', o.body) order by o.kind, o.sort_order)
        from public.project_outcomes o where o.project_id = p.id), '[]'::jsonb)
    );
$$;

-- payload: project fields (incl. category_id) + optional tool_ids, objectives, contributions, outcomes
create or replace function public.save_project(payload jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
  v_row public.projects;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change projects.' using errcode = '42501';
  end if;

  v_row := jsonb_populate_record(null::public.projects, payload);

  if v_id is null then
    insert into public.projects (
      title, slug, summary, headline, description, problem, process, role, client, category_id,
      start_date, end_date, is_published, is_featured, is_placeholder, sort_order,
      thumbnail_path, thumbnail_url, thumbnail_alt, theme, intro_style,
      live_url, prototype_url, repo_url
    ) values (
      v_row.title, v_row.slug, v_row.summary, v_row.headline, v_row.description, v_row.problem, v_row.process, v_row.role, v_row.client, v_row.category_id,
      v_row.start_date, v_row.end_date, coalesce(v_row.is_published, false), coalesce(v_row.is_featured, false),
      coalesce(v_row.is_placeholder, false),
      coalesce(v_row.sort_order, (select coalesce(max(sort_order), 0) + 1 from public.projects)),
      v_row.thumbnail_path, v_row.thumbnail_url, v_row.thumbnail_alt, coalesce(v_row.theme, '{}'::jsonb),
      coalesce(v_row.intro_style, 'default'), v_row.live_url, v_row.prototype_url, v_row.repo_url
    )
    returning id into v_id;
  else
    update public.projects set
      title = v_row.title, slug = v_row.slug, summary = v_row.summary, headline = v_row.headline,
      description = v_row.description, problem = v_row.problem, process = v_row.process,
      role = v_row.role, client = v_row.client, category_id = v_row.category_id,
      start_date = v_row.start_date, end_date = v_row.end_date,
      is_published = coalesce(v_row.is_published, false), is_featured = coalesce(v_row.is_featured, false),
      is_placeholder = coalesce(v_row.is_placeholder, false),
      sort_order = coalesce(v_row.sort_order, sort_order),
      thumbnail_path = v_row.thumbnail_path, thumbnail_url = v_row.thumbnail_url, thumbnail_alt = v_row.thumbnail_alt,
      theme = coalesce(v_row.theme, '{}'::jsonb), intro_style = coalesce(v_row.intro_style, 'default'),
      live_url = v_row.live_url, prototype_url = v_row.prototype_url, repo_url = v_row.repo_url
    where id = v_id;
    if not found then
      raise exception 'Project not found.' using errcode = 'P0002';
    end if;
  end if;

  if payload ? 'tool_ids' then
    delete from public.project_tools where project_id = v_id;
    insert into public.project_tools (project_id, tool_id)
    select v_id, x::uuid from jsonb_array_elements_text(payload -> 'tool_ids') as x
    on conflict do nothing;
  end if;

  if payload ? 'objectives' then
    delete from public.project_objectives where project_id = v_id;
    insert into public.project_objectives (project_id, body, sort_order)
    select v_id, public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'objectives') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'body') is not null;
  end if;

  if payload ? 'contributions' then
    delete from public.project_contributions where project_id = v_id;
    insert into public.project_contributions (project_id, body, sort_order)
    select v_id, public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'contributions') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'body') is not null;
  end if;

  if payload ? 'outcomes' then
    delete from public.project_outcomes where project_id = v_id;
    insert into public.project_outcomes (project_id, kind, title, body, sort_order)
    select v_id, coalesce(e ->> 'kind', 'outcome'), public.trim_text(e ->> 'title'), public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'outcomes') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'title') is not null;
  end if;

  return v_id;
end;
$$;

create or replace function public.reorder_rows(p_table text, p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can reorder.' using errcode = '42501';
  end if;
  if p_table not in ('projects', 'categories', 'tools', 'skills', 'services', 'testimonials', 'social_links', 'project_images') then
    raise exception 'This list cannot be reordered.' using errcode = '22023';
  end if;
  execute format(
    'update public.%I t set sort_order = o.ord - 1 from unnest($1) with ordinality as o(id, ord) where t.id = o.id',
    p_table
  ) using p_ids;
end;
$$;

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can see the dashboard.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'projects',          (select count(*) from public.projects),
    'published',         (select count(*) from public.projects where is_published),
    'featured',          (select count(*) from public.projects where is_featured),
    'placeholders',      (select count(*) from public.projects where is_placeholder),
    'drafts',            (select count(*) from public.projects where not is_published),
    'uncategorised',     (select count(*) from public.projects where category_id is null),
    'categories',        (select count(*) from public.categories),
    'tools',             (select count(*) from public.tools),
    'images',            (select count(*) from public.project_images),
    'skills',            (select count(*) from public.skills),
    'services',          (select count(*) from public.services),
    'testimonials',      (select count(*) from public.testimonials),
    'messages_new',      (select count(*) from public.contact_messages where status = 'new'),
    'messages_total',    (select count(*) from public.contact_messages)
  );
end;
$$;

revoke all on function public.stamp_project_admin() from public, anon, authenticated;
revoke all on function public.stamp_message_handler() from public, anon, authenticated;
revoke execute on function public.save_project(jsonb) from anon;
revoke execute on function public.reorder_rows(text, uuid[]) from anon;
revoke execute on function public.admin_dashboard_stats() from anon;


-- ▼▼▼ 20261110000800_private_contact.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 8  CONTACT FORM BEHIND THE PRIVATE SCHEMA
--  Same rules as before (validation + rate limits). The privileged part moves to
--  private.submit_contact_message; the public RPC is a SECURITY INVOKER wrapper.
-- ════════════════════════════════════════════════════════════════════════════

create or replace function private.submit_contact_message(
  p_name text,
  p_email text,
  p_message text,
  p_subject text default null,
  p_topics text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := public.trim_text(p_name);
  v_email text := lower(public.trim_text(p_email));
  v_message text := public.trim_text(p_message);
  v_subject text := public.trim_text(p_subject);
  v_topics text[];
  v_id uuid;
begin
  if v_name is null or char_length(v_name) > 100 then
    raise exception 'Please add your name (up to 100 characters).' using errcode = '22023';
  end if;
  if v_email is null or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then
    raise exception 'Please add a valid email address.' using errcode = '22023';
  end if;
  if v_message is null or char_length(v_message) > 5000 then
    raise exception 'Please write a message (up to 5000 characters).' using errcode = '22023';
  end if;
  if v_subject is not null and char_length(v_subject) > 160 then
    raise exception 'The subject is too long.' using errcode = '22023';
  end if;

  select coalesce(array_agg(t), '{}') into v_topics
  from (select distinct left(public.trim_text(x), 40) as t from unnest(coalesce(p_topics, '{}')) as x limit 10) s
  where t is not null;

  -- rate limits: 3 messages per address per 10 minutes, 30 per hour overall
  if (select count(*) from public.contact_messages m
      where lower(m.email) = v_email and m.created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'You have sent a few messages already — please wait a little before sending another.' using errcode = '53400';
  end if;
  if (select count(*) from public.contact_messages m where m.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'The inbox is busy right now — please try again later.' using errcode = '53400';
  end if;

  insert into public.contact_messages (name, email, subject, topics, message)
  values (v_name, v_email, v_subject, v_topics, v_message)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function private.submit_contact_message(text, text, text, text, text[]) from public;
grant execute on function private.submit_contact_message(text, text, text, text, text[]) to anon, authenticated;

create or replace function public.submit_contact_message(
  p_name text,
  p_email text,
  p_message text,
  p_subject text default null,
  p_topics text[] default '{}'
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.submit_contact_message(p_name, p_email, p_message, p_subject, p_topics);
$$;

revoke all on function public.submit_contact_message(text, text, text, text, text[]) from public;
grant execute on function public.submit_contact_message(text, text, text, text, text[]) to anon, authenticated;


-- ▼▼▼ 20261110000900_testimonials_index.sql ▼▼▼
-- Janna portfolio — 9  index for testimonials.project_id (Supabase performance advisor)
create index if not exists testimonials_project_idx on public.testimonials (project_id);


-- ▼▼▼ 20261116001000_type_audience_api.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 10  PROJECT TYPE, TARGET AUDIENCE, BY-CATEGORY API
--   • projects.project_type     e.g. "Mobile app", "Website", "Brand identity"
--   • projects.target_audience  who the project is for
--   • projects_by_category(slug)  published projects of one category
--   • project_gallery(slug)       the images of one project
--   • save_project keeps both new fields
--   • the sample projects are renamed Project 1–5 (still marked as samples)
-- ════════════════════════════════════════════════════════════════════════════

alter table public.projects
  add column if not exists project_type text check (char_length(project_type) <= 80),
  add column if not exists target_audience text check (char_length(target_audience) <= 1000);

-- published projects in one category (by its slug), with all their details
create or replace function public.projects_by_category(p_category text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(public.project_json(p) order by p.sort_order, p.created_at), '[]'::jsonb)
  from public.projects p
  join public.categories c on c.id = p.category_id
  where p.is_published and c.slug = p_category;
$$;

-- the gallery of one project (RLS hides drafts from visitors)
create or replace function public.project_gallery(p_slug text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(i) order by i.sort_order, i.created_at), '[]'::jsonb)
  from public.project_images i
  join public.projects p on p.id = i.project_id
  where p.slug = p_slug;
$$;

grant execute on function public.projects_by_category(text) to anon, authenticated;
grant execute on function public.project_gallery(text) to anon, authenticated;

create or replace function public.save_project(payload jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := nullif(payload ->> 'id', '')::uuid;
  v_row public.projects;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change projects.' using errcode = '42501';
  end if;

  v_row := jsonb_populate_record(null::public.projects, payload);

  if v_id is null then
    insert into public.projects (
      title, slug, summary, headline, description, problem, process, role, client, category_id,
      project_type, target_audience,
      start_date, end_date, is_published, is_featured, is_placeholder, sort_order,
      thumbnail_path, thumbnail_url, thumbnail_alt, theme, intro_style,
      live_url, prototype_url, repo_url
    ) values (
      v_row.title, v_row.slug, v_row.summary, v_row.headline, v_row.description, v_row.problem, v_row.process, v_row.role, v_row.client, v_row.category_id,
      public.trim_text(v_row.project_type), public.trim_text(v_row.target_audience),
      v_row.start_date, v_row.end_date, coalesce(v_row.is_published, false), coalesce(v_row.is_featured, false),
      coalesce(v_row.is_placeholder, false),
      coalesce(v_row.sort_order, (select coalesce(max(sort_order), 0) + 1 from public.projects)),
      v_row.thumbnail_path, v_row.thumbnail_url, v_row.thumbnail_alt, coalesce(v_row.theme, '{}'::jsonb),
      coalesce(v_row.intro_style, 'default'), v_row.live_url, v_row.prototype_url, v_row.repo_url
    )
    returning id into v_id;
  else
    update public.projects set
      title = v_row.title, slug = v_row.slug, summary = v_row.summary, headline = v_row.headline,
      description = v_row.description, problem = v_row.problem, process = v_row.process,
      role = v_row.role, client = v_row.client, category_id = v_row.category_id,
      project_type = public.trim_text(v_row.project_type), target_audience = public.trim_text(v_row.target_audience),
      start_date = v_row.start_date, end_date = v_row.end_date,
      is_published = coalesce(v_row.is_published, false), is_featured = coalesce(v_row.is_featured, false),
      is_placeholder = coalesce(v_row.is_placeholder, false),
      sort_order = coalesce(v_row.sort_order, sort_order),
      thumbnail_path = v_row.thumbnail_path, thumbnail_url = v_row.thumbnail_url, thumbnail_alt = v_row.thumbnail_alt,
      theme = coalesce(v_row.theme, '{}'::jsonb), intro_style = coalesce(v_row.intro_style, 'default'),
      live_url = v_row.live_url, prototype_url = v_row.prototype_url, repo_url = v_row.repo_url
    where id = v_id;
    if not found then
      raise exception 'Project not found.' using errcode = 'P0002';
    end if;
  end if;

  if payload ? 'tool_ids' then
    delete from public.project_tools where project_id = v_id;
    insert into public.project_tools (project_id, tool_id)
    select v_id, x::uuid from jsonb_array_elements_text(payload -> 'tool_ids') as x
    on conflict do nothing;
  end if;

  if payload ? 'objectives' then
    delete from public.project_objectives where project_id = v_id;
    insert into public.project_objectives (project_id, body, sort_order)
    select v_id, public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'objectives') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'body') is not null;
  end if;

  if payload ? 'contributions' then
    delete from public.project_contributions where project_id = v_id;
    insert into public.project_contributions (project_id, body, sort_order)
    select v_id, public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'contributions') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'body') is not null;
  end if;

  if payload ? 'outcomes' then
    delete from public.project_outcomes where project_id = v_id;
    insert into public.project_outcomes (project_id, kind, title, body, sort_order)
    select v_id, coalesce(e ->> 'kind', 'outcome'), public.trim_text(e ->> 'title'), public.trim_text(e ->> 'body'), (ord - 1)::int
    from jsonb_array_elements(payload -> 'outcomes') with ordinality as a(e, ord)
    where public.trim_text(e ->> 'title') is not null;
  end if;

  return v_id;
end;
$$;

revoke all on function public.save_project(jsonb) from public;
revoke execute on function public.save_project(jsonb) from anon;
grant execute on function public.save_project(jsonb) to authenticated;

-- the samples become "Project 1–5" (texts mentioning the old name follow)
update public.projects set
  title = replace(title, 'Website ', 'Project '),
  slug = replace(slug, 'website-', 'project-'),
  description = replace(description, 'Website ', 'Project '),
  problem = replace(problem, 'Website ', 'Project '),
  process = replace(process, 'Website ', 'Project '),
  thumbnail_alt = replace(thumbnail_alt, 'Website ', 'Project ')
where is_placeholder and slug ~ '^website-[0-9]+$';

update public.project_objectives o set body = replace(o.body, 'Website ', 'Project ')
from public.projects p where p.id = o.project_id and p.is_placeholder and o.body like '%Website %';

update public.project_images i set alt = replace(i.alt, 'Website ', 'Project ')
from public.projects p where p.id = i.project_id and p.is_placeholder and i.alt like '%Website %';

update public.projects set thumbnail_url = replace(thumbnail_url, '/placeholders/website-', '/placeholders/project-')
where thumbnail_url like '/placeholders/website-%';
update public.project_images set url = replace(url, '/placeholders/website-', '/placeholders/project-')
where url like '/placeholders/website-%';

update public.projects set
  project_type = coalesce(project_type, 'Sample type — e.g. Website'),
  target_audience = coalesce(target_audience, 'Sample audience — describe who this project is for.')
where is_placeholder;


-- ▼▼▼ 20261124001100_pages_content.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 11  PAGE CONTENT
--   • pages          one row per static page: menu label, heading, intro, extra copy
--   • process_steps  the steps on the Process page
--   • faqs           the questions on the FAQ page
--   Everyone can read what is published; only admins can change it.
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.pages (
  slug            text primary key check (slug ~ '^[a-z0-9-]{1,40}$'),
  nav_label       text not null check (char_length(nav_label) between 1 and 40),
  nav_note        text check (char_length(nav_note) <= 80),
  kicker          text check (char_length(kicker) <= 60),
  title           text not null check (char_length(title) between 1 and 120),
  title_accent    text check (char_length(title_accent) <= 120),
  intro           text check (char_length(intro) <= 1200),
  body            jsonb not null default '{}'::jsonb,
  seo_title       text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 200),
  sort_order      integer not null default 0,
  in_main_menu    boolean not null default true,
  is_published    boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.process_steps (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 60),
  summary      text check (char_length(summary) <= 300),
  details      text check (char_length(details) <= 1200),
  outputs      text[] not null default '{}',
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.faqs (
  id           uuid primary key default gen_random_uuid(),
  question     text not null check (char_length(question) between 1 and 200),
  answer       text not null check (char_length(answer) between 1 and 1500),
  topic        text check (char_length(topic) <= 40),
  sort_order   integer not null default 0,
  is_published boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists process_steps_order_idx on public.process_steps (sort_order);
create index if not exists faqs_order_idx on public.faqs (sort_order);

do $$
declare t text;
begin
  foreach t in array array['pages', 'process_steps', 'faqs'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "public reads published %1$s" on public.%1$I', t);
    execute format('create policy "public reads published %1$s" on public.%1$I for select to anon, authenticated using (is_published or (select public.is_admin()))', t);
    execute format('drop policy if exists "admins insert %1$s" on public.%1$I', t);
    execute format('create policy "admins insert %1$s" on public.%1$I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('drop policy if exists "admins update %1$s" on public.%1$I', t);
    execute format('create policy "admins update %1$s" on public.%1$I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('drop policy if exists "admins delete %1$s" on public.%1$I', t);
    execute format('create policy "admins delete %1$s" on public.%1$I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- ── content ─────────────────────────────────────────────────────────────────

insert into public.pages (slug, nav_label, nav_note, kicker, title, title_accent, intro, body, seo_title, seo_description, sort_order, in_main_menu) values
('home', 'Home', 'Start here', 'Portfolio · 2026', 'Janna Khaled', null,
 'A UX/UI designer who also builds what she designs.', '{}', 'Janna Khaled — UX/UI & web designer',
 'Portfolio of Janna Khaled, a UX/UI designer who designs interfaces and builds them for the web.', 0, true),
('work', 'Work', 'Projects & case studies', 'Selected work', 'Work', null,
 'Apps, websites, brands and the odd browser game — each one designed, and most of them built.', '{}', 'Work — Janna Khaled',
 'Selected UX/UI, web design and front-end projects by Janna Khaled.', 1, true),
('about', 'About', 'Who’s behind this', 'About', 'Janna', null,
 'A UX/UI designer who builds what she designs.', '{}', 'About — Janna Khaled',
 'Who Janna Khaled is, how she thinks about design and what she works with.', 2, true),
('services', 'Services', 'What I can do for you', 'Services', 'What I', 'can do for you',
 'I work across the whole path of a digital product — from the first question about who it is for, to an interface that is built, tested and shipped.',
 '{"promise": "Every service ends with something real: a tested prototype, a working site or a system someone else can pick up.", "cta": "Have a project in mind?"}',
 'Services — Janna Khaled', 'UX/UI design, web design and front-end development, and interactive prototypes.', 3, true),
('process', 'Process', 'How a project moves', 'Process', 'How a project', 'moves',
 'Five steps, in this order, every time. The steps stay the same; what changes is how long each one takes.',
 '{"note": "The order matters more than the tools: people first, pixels later, code last — and then back to people to test it."}',
 'Process — Janna Khaled', 'How Janna Khaled takes a project from research to a working prototype.', 4, true),
('toolbox', 'Toolbox', 'Tools & skills', 'Toolbox', 'Made', 'with',
 'The software, languages and skills behind the work. Design happens in Figma and Illustrator, 3D in Blender, and everything ends up in code.',
 '{"skills_title": "Skills", "tools_title": "Tools"}',
 'Toolbox — Janna Khaled', 'The design tools, languages and skills Janna Khaled works with.', 5, false),
('index', 'Index', 'Every project, at a glance', 'Index', 'Index of', 'work',
 'Every published project in one list — year, type and category — for when you just want the facts.',
 '{}', 'Index — Janna Khaled', 'A compact list of every project in Janna Khaled''s portfolio.', 6, false),
('faq', 'FAQ', 'Questions people ask', 'FAQ', 'Good', 'questions',
 'The things people usually ask before we start working together.',
 '{"still": "Still have a question?"}', 'FAQ — Janna Khaled', 'Answers to common questions about working with Janna Khaled.', 7, false),
('colophon', 'Colophon', 'How this site is built', 'Colophon', 'How this', 'site is built',
 'This portfolio is designed and built by me. Here is what it is made of.',
 '{"stack": [
   {"name": "React + Vite", "role": "The interface and the build"},
   {"name": "Supabase", "role": "Database, storage, login and the contact form"},
   {"name": "GSAP + Lenis", "role": "Scroll animation and smooth scrolling"},
   {"name": "Three.js", "role": "The water effect on the home page"},
   {"name": "Bricolage Grotesque + Inter Tight", "role": "Display and text typefaces"}
 ],
 "notes": [
   "Every page reads its words from the database, so the site can change without new code.",
   "The admin dashboard is protected by Supabase Auth and Row Level Security.",
   "Prefer things still? Switch Creative mode off and every animation stops."
 ]}',
 'Colophon — Janna Khaled', 'The design and technology behind Janna Khaled''s portfolio website.', 8, false),
('contact', 'Contact', 'Say hi', 'Contact', 'Let’s', 'talk',
 'Tell me about your project, a role, or just say hi — I read every message.', '{}', 'Contact — Janna Khaled',
 'Get in touch with Janna Khaled about a project or a role.', 9, true)
on conflict (slug) do nothing;

insert into public.process_steps (title, summary, details, outputs, sort_order)
select * from (values
  ('Research', 'Start with people: who is this for, and what do they actually need?',
   'Interviews, a look at what already exists, and a clear question to answer. Nothing gets drawn until I can say who it is for in one sentence.',
   array['User questions', 'Competitor review', 'Problem statement'], 0),
  ('Ideation', 'Lots of rough ideas, fast. Sketches before pixels.',
   'Many directions on paper, then the two or three that answer the question best. Cheap to make, cheap to throw away.',
   array['Sketches', 'User flows', 'Concept directions'], 1),
  ('Wireframing', 'Structure first — layout, flow and hierarchy in plain grey boxes.',
   'Grey boxes keep the conversation about structure: what comes first, what can wait, and how someone gets from A to B.',
   array['Wireframes', 'Site map', 'Content hierarchy'], 2),
  ('UI design', 'Colour, type and motion: the part where it gets a personality.',
   'A visual system — colour, type, components and motion — applied to every screen, so the product feels like one thing.',
   array['Visual system', 'Final screens', 'Motion notes'], 3),
  ('Prototyping', 'Click it, test it, break it — then build it for real, often in React.',
   'A clickable prototype to test with real people, then the real thing in code, so what ships is what was designed.',
   array['Clickable prototype', 'Usability notes', 'Working build'], 4)
) as v(title, summary, details, outputs, sort_order)
where not exists (select 1 from public.process_steps);

insert into public.faqs (question, answer, topic, sort_order)
select * from (values
  ('What kind of work do you do?', 'UX/UI design for apps and websites, web design that I also build in React, interactive prototypes — and 3D, logos and brand identity, illustration and posters.', 'Work', 0),
  ('Do you only design, or do you build too?', 'Both. I design in Figma and then build the front-end in React, so the motion and details survive the handover.', 'Work', 1),
  ('Which tools do you use?', 'Figma and Adobe Illustrator for design, Blender for 3D, and HTML, CSS, JavaScript and React for building. The Toolbox page has the full list.', 'Work', 2),
  ('How does a project usually start?', 'With a conversation about who the product is for and what it needs to do. From there I follow the five steps on the Process page.', 'Process', 3),
  ('Can I see how you think, not just the final screens?', 'Yes — every case study shows the question, the process and the outcome, not just the final screens.', 'Process', 4),
  ('How do I get in touch?', 'Use the form on the Contact page. It goes straight to me, and I reply as soon as I can.', 'Contact', 5)
) as v(question, answer, topic, sort_order)
where not exists (select 1 from public.faqs);

-- one page's content by slug (handy for the API / Postman)
create or replace function public.page_content(p_slug text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p) from public.pages p where p.slug = p_slug and p.is_published;
$$;
grant execute on function public.page_content(text) to anon, authenticated;


-- ▼▼▼ 20261124001200_archive_project.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 12  ARCHIVE + REAL WORK LIVE
--   • adds ARCHIVE (@shades.arch1ve): the e-commerce website Janna designed and built for a
--     vintage eyewear brand on Instagram, sent to them as an unsolicited pitch
--   • publishes the real projects and takes the Project 1–5 samples off the site
-- ════════════════════════════════════════════════════════════════════════════

insert into public.projects (
  title, slug, summary, headline, description, problem, process, target_audience, role, client, project_type,
  category_id, start_date, is_published, is_featured, is_placeholder, sort_order,
  thumbnail_url, thumbnail_alt, theme, intro_style, live_url
)
select
  'ARCHIVE', 'archive',
  'An e-commerce website for a vintage eyewear brand on Instagram.',
  'Not a store. An archive of frames worth keeping.',
  E'ARCHIVE (@shades.arch1ve) sells rare and vintage eyewear through Instagram.\nI designed and built the online store the brand does not have yet, and sent it to them as an unsolicited pitch. Every frame is catalogued like a museum piece: a figure number, a hand drawing, the frame and lens condition graded out of ten, and three ways to look at it.',
  E'How do you sell one-of-a-kind frames online? On Instagram a pair is one photo in a feed; a store has to let people look closely, compare and buy, without losing the feeling of a collection.',
  E'The idea came first: treat the shop like an archive. Each pair became a numbered figure (FIG.01–FIG.13) with a technical sheet — drawing number, frame, lens, release date and condition.\nThe product page lets you switch between the specimen, a line drawing and the photograph, and hover to x-ray the frame. The catalogue is filtered by house (Oakley, Vivienne Westwood, Miu Miu, Maui Jim, Ray-Ban), with a bag that keeps what you add.',
  'People who follow @shades.arch1ve and buy vintage and designer eyewear — and the brand itself: the pitch has to show them what their store could be.',
  'Concept, UX/UI design & front-end',
  'ARCHIVE (@shades.arch1ve) — unsolicited pitch',
  'E-commerce website',
  (select id from public.categories where slug = 'web-design'),
  date '2026-11-01', true, true, false, 0,
  '/placeholders/archive-home.jpg', 'The ARCHIVE home page: hand-drawn eyewear and the ARCHIVE wordmark',
  '{"bg": "#f4f4f2", "fg": "#0b0b0b", "muted": "#6b6b68", "accent": "#0b0b0b", "accent2": "#0b0b0b"}'::jsonb,
  'default',
  'https://claude.ai/artifact/BUC8x4eYhtZKG5kwEjLJzj'
where not exists (select 1 from public.projects where slug = 'archive');

insert into public.project_objectives (project_id, body, sort_order)
select p.id, v.body, v.ord
from public.projects p,
  (values
    ('Turn the brand''s Instagram catalogue into a store people can browse, compare and buy from.', 0),
    ('Give every frame a proper record: number, drawing, condition and release date.', 1),
    ('Keep the vintage, archival feel of the brand in every screen.', 2)
  ) as v(body, ord)
where p.slug = 'archive' and not exists (select 1 from public.project_objectives o where o.project_id = p.id);

insert into public.project_contributions (project_id, body, sort_order)
select p.id, v.body, v.ord
from public.projects p,
  (values ('Concept and pitch', 0), ('UX/UI design of the store and product pages', 1), ('Front-end build in React', 2)) as v(body, ord)
where p.slug = 'archive' and not exists (select 1 from public.project_contributions c where c.project_id = p.id);

insert into public.project_outcomes (project_id, kind, title, body, sort_order)
select p.id, v.kind, v.title, v.body, v.ord
from public.projects p,
  (values
    ('deliverable', 'Working store prototype', '13 catalogued frames, five houses, a bag', 0),
    ('deliverable', 'Product page with three views', 'Specimen, drawing and photograph', 1),
    ('outcome', 'A pitch the brand can click through', 'Sent to @shades.arch1ve as a live link', 2)
  ) as v(kind, title, body, ord)
where p.slug = 'archive' and not exists (select 1 from public.project_outcomes o where o.project_id = p.id);

insert into public.project_tools (project_id, tool_id)
select p.id, t.id from public.projects p, public.tools t
where p.slug = 'archive' and t.slug in ('react', 'javascript', 'css')
on conflict do nothing;

insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, v.kind, v.url, v.alt, v.caption, v.ord
from public.projects p,
  (values
    ('final_ui', '/placeholders/archive-home.jpg', 'ARCHIVE home page with hand-drawn frames', 'Home — the archive opens with drawings, not photos', 0),
    ('final_ui', '/placeholders/archive-new-in.jpg', 'New in: a grid of catalogued sunglasses', 'New in — every pair is a numbered figure', 1),
    ('final_ui', '/placeholders/archive-product.jpg', 'Product page for the Oakley A Wire 2.0', 'Product page — specimen, drawing or photograph, and a graded technical sheet', 2),
    ('final_ui', '/placeholders/archive-about.jpg', 'The statement: not a store, an archive of frames worth keeping', 'The idea, in one line', 3),
    ('final_ui', '/placeholders/archive-mobile.jpg', 'ARCHIVE on a phone', 'On mobile', 4)
  ) as v(kind, url, alt, caption, ord)
where p.slug = 'archive' and not exists (select 1 from public.project_images i where i.project_id = p.id);

-- real work on, samples off (the samples stay in the database as drafts)
update public.projects set is_published = true where slug in ('artlock', 'mystery-hotel', 'admove', 'playground');
update public.projects set is_published = false, is_featured = false where is_placeholder;
update public.projects set sort_order = case slug when 'archive' then 0 when 'artlock' then 1 when 'admove' then 2 when 'mystery-hotel' then 3 when 'playground' then 4 else sort_order end
where slug in ('archive', 'artlock', 'admove', 'mystery-hotel', 'playground');

-- what else Janna does: 3D, logos, illustration and posters
insert into public.services (title, description, sort_order, is_published)
select v.title, v.description, v.ord, true
from (values
  ('3D design', '3D objects, scenes and product renders made in Blender, for screens, campaigns and interfaces.', 3),
  ('Logos & brand identity', 'Logos, wordmarks and the visual identity around them — colour, type and how it all works together.', 4),
  ('Illustration & posters', 'Illustrations and posters for events, brands and campaigns, made in Illustrator.', 5)
) as v(title, description, ord)
where not exists (select 1 from public.services s where s.title = v.title);

insert into public.skills (name, group_name, sort_order, is_visible)
select v.name, v.grp, v.ord, true
from (values ('Logo design', 'Design', 20), ('Illustration', 'Design', 21), ('Poster design', 'Design', 22)) as v(name, grp, ord)
on conflict (name) do nothing;


-- ▼▼▼ seed.sql ▼▼▼
-- ════════════════════════════════════════════════════════════════════════
--  Janna portfolio — SEED (generated by supabase/seed/build.mjs — edit data.mjs, not this file)
--  Safe to run more than once: rows that already exist (same slug/name) are skipped.
--  Project 1–5 are SAMPLE projects (is_placeholder = true).
-- ════════════════════════════════════════════════════════════════════════

begin;

-- profile (single row)
insert into public.profile (id, full_name, role_title, headline, short_bio, bio, location, email, availability)
values (1, 'Janna', 'UX/UI & web designer', 'A UX/UI designer who also builds what she designs.', 'I’m Janna, a UX/UI designer who loves the space where design turns into something you can actually play with.', 'I’m Janna, a UX/UI designer who loves the space where design turns into something you can actually play with.

Most of what I make starts in Figma and ends up in React — browser games, interactive sites and the odd experiment — with as much atmosphere as I can fit in.', null, 'hello@yourname.com', null)
on conflict (id) do nothing;

-- social links
insert into public.social_links (label, url, sort_order) select 'Behance', 'https://www.behance.net/', 0 where not exists (select 1 from public.social_links where label = 'Behance');
insert into public.social_links (label, url, sort_order) select 'LinkedIn', 'https://www.linkedin.com/', 1 where not exists (select 1 from public.social_links where label = 'LinkedIn');
insert into public.social_links (label, url, sort_order) select 'Instagram', 'https://www.instagram.com/', 2 where not exists (select 1 from public.social_links where label = 'Instagram');

-- categories
insert into public.categories (name, slug, description, sort_order) values ('Web design', 'web-design', 'Websites and landing pages.', 0) on conflict (slug) do nothing;
insert into public.categories (name, slug, description, sort_order) values ('UX/UI', 'ux-ui', 'Apps, flows and interfaces.', 1) on conflict (slug) do nothing;
insert into public.categories (name, slug, description, sort_order) values ('Branding', 'branding', 'Identity and visual systems.', 2) on conflict (slug) do nothing;
insert into public.categories (name, slug, description, sort_order) values ('Interaction', 'interaction', 'Motion, games and playful UI.', 3) on conflict (slug) do nothing;
insert into public.categories (name, slug, description, sort_order) values ('Front-end', 'front-end', 'Designed and built in code.', 4) on conflict (slug) do nothing;

-- tools
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('Figma', 'figma', 'software', 'Interface design', 'design', '#dff36b', '/tools/figma.svg', 0) on conflict (slug) do nothing;
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('Visual Studio Code', 'vscode', 'software', 'Code editor', 'code', '#cfe2ff', '/tools/vscode.svg', 1) on conflict (slug) do nothing;
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('Blender', 'blender', 'software', '3D & motion', '3d', '#ffd2c2', '/tools/blender.svg', 2) on conflict (slug) do nothing;
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('Adobe Illustrator', 'illustrator', 'software', 'Vector & brand', 'vector', '#ffcf6b', '/tools/illustrator.svg', 3) on conflict (slug) do nothing;
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('HTML', 'html', 'language', 'Structure', 'markup', '#ffd9c7', '/tools/html.svg', 4) on conflict (slug) do nothing;
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('CSS', 'css', 'language', 'Style & layout', 'style', '#d9ecff', '/tools/css.svg', 5) on conflict (slug) do nothing;
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('JavaScript', 'javascript', 'language', 'Interaction', 'script', '#fff0a8', '/tools/javascript.svg', 6) on conflict (slug) do nothing;
insert into public.tools (name, slug, kind, category_label, icon, accent, logo_url, sort_order) values ('React', 'react', 'framework', 'Components', 'components', '#cdf3ee', '/tools/react.svg', 7) on conflict (slug) do nothing;

-- skills
insert into public.skills (name, group_name, sort_order) values ('UX research', 'Design', 0) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('Wireframing', 'Design', 1) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('UI design', 'Design', 2) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('Prototyping', 'Design', 3) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('Interaction design', 'Design', 4) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('Motion', 'Design', 5) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('Visual identity', 'Design', 6) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('Front-end · React', 'Development', 7) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('Game UI', 'Development', 8) on conflict (name) do nothing;
insert into public.skills (name, group_name, sort_order) values ('3D', 'Other', 9) on conflict (name) do nothing;

-- services
insert into public.services (title, description, sort_order) select 'UX/UI design', 'Research, flows, wireframes and polished interfaces for apps and websites.', 0 where not exists (select 1 from public.services where title = 'UX/UI design');
insert into public.services (title, description, sort_order) select 'Web design & front-end', 'Websites designed and then built in React, with motion that has a reason.', 1 where not exists (select 1 from public.services where title = 'Web design & front-end');
insert into public.services (title, description, sort_order) select 'Interactive prototypes', 'Clickable, testable prototypes — from Figma to working code.', 2 where not exists (select 1 from public.services where title = 'Interactive prototypes');

-- settings
insert into public.site_settings (key, value, is_public) values ('site_title', '"Janna — UX/UI & web designer"'::jsonb, true) on conflict (key) do nothing;
insert into public.site_settings (key, value, is_public) values ('meta_description', '"Portfolio of Janna, a UX/UI designer who builds what she designs."'::jsonb, true) on conflict (key) do nothing;
insert into public.site_settings (key, value, is_public) values ('contact_email', '"hello@yourname.com"'::jsonb, true) on conflict (key) do nothing;
insert into public.site_settings (key, value, is_public) values ('show_testimonials', 'true'::jsonb, true) on conflict (key) do nothing;
insert into public.site_settings (key, value, is_public) values ('show_services', 'true'::jsonb, true) on conflict (key) do nothing;
insert into public.site_settings (key, value, is_public) values ('mark_placeholders', 'true'::jsonb, true) on conflict (key) do nothing;

-- projects (+ their categories, tools, lists and images), only when the project is new
-- Project 1  (SAMPLE)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Project 1', 'project-1', 'Sample type — e.g. Website', 'Sample audience — describe who this project is for.', (select id from public.categories where slug = 'web-design'), 'Sample project — a placeholder that shows how a case study will look.', 'Sample headline — replace me.', 'This is placeholder content for Project 1. It shows how a project page looks with real text and images. Replace it from the admin dashboard with your project’s overview: what it is, who it is for and why it exists.', 'Sample text for Project 1. Describe the problem or question this project answers.', 'Sample text for Project 1. Walk through how you got from research to the final design — sketches, wireframes, testing, iterations.', 'Sample role — e.g. UX/UI designer & front-end developer', null, true, true, true, 0, '/placeholders/project-1.jpg', 'Project 1 — sample cover image', '{"bg":"#a3121c","fg":"#f5efe2","muted":"#e9b9b0","accent":"#f5efe2","accent2":"#ffcf6b"}'::jsonb, 'default')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['figma', 'react', 'css']::text[])
),
objs as (
  insert into public.project_objectives (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample objective one for Project 1', 0), ('Sample objective two', 1), ('Sample objective three', 2)) as v(body, ord)
),
contribs as (
  insert into public.project_contributions (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample contribution — research', 0), ('Sample contribution — UX/UI design', 1), ('Sample contribution — front-end build', 2)) as v(body, ord)
),
outs as (
  insert into public.project_outcomes (project_id, kind, title, body, sort_order)
  select np.id, v.kind, v.title, v.body, v.ord from new_project np cross join (values ('deliverable', 'Sample deliverable — responsive website', null::text, 0), ('deliverable', 'Sample deliverable — design system', null::text, 1), ('outcome', 'Sample outcome', 'Replace with what the project achieved. Only add results you can stand behind.'::text, 2)) as v(kind, title, body, ord)
)
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select np.id, v.kind, v.url, v.alt, v.caption, v.ord from new_project np cross join (values ('wireframe', '/placeholders/project-1-wireframe.jpg', 'Project 1 — sample wireframe', 'Sample wireframe', 0), ('final_ui', '/placeholders/project-1-screen.jpg', 'Project 1 — sample screen', 'Sample final screen', 1)) as v(kind, url, alt, caption, ord);

-- Project 2  (SAMPLE)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Project 2', 'project-2', 'Sample type — e.g. Website', 'Sample audience — describe who this project is for.', (select id from public.categories where slug = 'ux-ui'), 'Sample project — a placeholder that shows how a case study will look.', 'Sample headline — replace me.', 'This is placeholder content for Project 2. It shows how a project page looks with real text and images. Replace it from the admin dashboard with your project’s overview: what it is, who it is for and why it exists.', 'Sample text for Project 2. Describe the problem or question this project answers.', 'Sample text for Project 2. Walk through how you got from research to the final design — sketches, wireframes, testing, iterations.', 'Sample role — e.g. UX/UI designer & front-end developer', null, true, false, true, 1, '/placeholders/project-2.jpg', 'Project 2 — sample cover image', '{"bg":"#101114","fg":"#f2f2ee","muted":"#9a9a94","accent":"#d5ff45","accent2":"#9a8cff"}'::jsonb, 'blur')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['figma', 'illustrator']::text[])
),
objs as (
  insert into public.project_objectives (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample objective one for Project 2', 0), ('Sample objective two', 1), ('Sample objective three', 2)) as v(body, ord)
),
contribs as (
  insert into public.project_contributions (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample contribution — research', 0), ('Sample contribution — UX/UI design', 1), ('Sample contribution — front-end build', 2)) as v(body, ord)
),
outs as (
  insert into public.project_outcomes (project_id, kind, title, body, sort_order)
  select np.id, v.kind, v.title, v.body, v.ord from new_project np cross join (values ('deliverable', 'Sample deliverable — responsive website', null::text, 0), ('deliverable', 'Sample deliverable — design system', null::text, 1), ('outcome', 'Sample outcome', 'Replace with what the project achieved. Only add results you can stand behind.'::text, 2)) as v(kind, title, body, ord)
)
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select np.id, v.kind, v.url, v.alt, v.caption, v.ord from new_project np cross join (values ('wireframe', '/placeholders/project-2-wireframe.jpg', 'Project 2 — sample wireframe', 'Sample wireframe', 0), ('final_ui', '/placeholders/project-2-screen.jpg', 'Project 2 — sample screen', 'Sample final screen', 1)) as v(kind, url, alt, caption, ord);

-- Project 3  (SAMPLE)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Project 3', 'project-3', 'Sample type — e.g. Website', 'Sample audience — describe who this project is for.', (select id from public.categories where slug = 'branding'), 'Sample project — a placeholder that shows how a case study will look.', 'Sample headline — replace me.', 'This is placeholder content for Project 3. It shows how a project page looks with real text and images. Replace it from the admin dashboard with your project’s overview: what it is, who it is for and why it exists.', 'Sample text for Project 3. Describe the problem or question this project answers.', 'Sample text for Project 3. Walk through how you got from research to the final design — sketches, wireframes, testing, iterations.', 'Sample role — e.g. UX/UI designer & front-end developer', null, true, false, true, 2, '/placeholders/project-3.jpg', 'Project 3 — sample cover image', '{"bg":"#cfe2ff","fg":"#0b0b0b","muted":"#4b5568","accent":"#ff6a1a","accent2":"#2f5bff"}'::jsonb, 'ticker')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['figma', 'html', 'css', 'javascript']::text[])
),
objs as (
  insert into public.project_objectives (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample objective one for Project 3', 0), ('Sample objective two', 1), ('Sample objective three', 2)) as v(body, ord)
),
contribs as (
  insert into public.project_contributions (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample contribution — research', 0), ('Sample contribution — UX/UI design', 1), ('Sample contribution — front-end build', 2)) as v(body, ord)
),
outs as (
  insert into public.project_outcomes (project_id, kind, title, body, sort_order)
  select np.id, v.kind, v.title, v.body, v.ord from new_project np cross join (values ('deliverable', 'Sample deliverable — responsive website', null::text, 0), ('deliverable', 'Sample deliverable — design system', null::text, 1), ('outcome', 'Sample outcome', 'Replace with what the project achieved. Only add results you can stand behind.'::text, 2)) as v(kind, title, body, ord)
)
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select np.id, v.kind, v.url, v.alt, v.caption, v.ord from new_project np cross join (values ('wireframe', '/placeholders/project-3-wireframe.jpg', 'Project 3 — sample wireframe', 'Sample wireframe', 0), ('final_ui', '/placeholders/project-3-screen.jpg', 'Project 3 — sample screen', 'Sample final screen', 1)) as v(kind, url, alt, caption, ord);

-- Project 4  (SAMPLE)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Project 4', 'project-4', 'Sample type — e.g. Website', 'Sample audience — describe who this project is for.', (select id from public.categories where slug = 'interaction'), 'Sample project — a placeholder that shows how a case study will look.', 'Sample headline — replace me.', 'This is placeholder content for Project 4. It shows how a project page looks with real text and images. Replace it from the admin dashboard with your project’s overview: what it is, who it is for and why it exists.', 'Sample text for Project 4. Describe the problem or question this project answers.', 'Sample text for Project 4. Walk through how you got from research to the final design — sketches, wireframes, testing, iterations.', 'Sample role — e.g. UX/UI designer & front-end developer', null, true, false, true, 3, '/placeholders/project-4.jpg', 'Project 4 — sample cover image', '{"bg":"#ffd2c2","fg":"#0b0b0b","muted":"#6a4a40","accent":"#2f5bff","accent2":"#a3121c"}'::jsonb, 'bounce')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['react', 'javascript', 'blender']::text[])
),
objs as (
  insert into public.project_objectives (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample objective one for Project 4', 0), ('Sample objective two', 1), ('Sample objective three', 2)) as v(body, ord)
),
contribs as (
  insert into public.project_contributions (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample contribution — research', 0), ('Sample contribution — UX/UI design', 1), ('Sample contribution — front-end build', 2)) as v(body, ord)
),
outs as (
  insert into public.project_outcomes (project_id, kind, title, body, sort_order)
  select np.id, v.kind, v.title, v.body, v.ord from new_project np cross join (values ('deliverable', 'Sample deliverable — responsive website', null::text, 0), ('deliverable', 'Sample deliverable — design system', null::text, 1), ('outcome', 'Sample outcome', 'Replace with what the project achieved. Only add results you can stand behind.'::text, 2)) as v(kind, title, body, ord)
)
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select np.id, v.kind, v.url, v.alt, v.caption, v.ord from new_project np cross join (values ('wireframe', '/placeholders/project-4-wireframe.jpg', 'Project 4 — sample wireframe', 'Sample wireframe', 0), ('final_ui', '/placeholders/project-4-screen.jpg', 'Project 4 — sample screen', 'Sample final screen', 1)) as v(kind, url, alt, caption, ord);

-- Project 5  (SAMPLE)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Project 5', 'project-5', 'Sample type — e.g. Website', 'Sample audience — describe who this project is for.', (select id from public.categories where slug = 'front-end'), 'Sample project — a placeholder that shows how a case study will look.', 'Sample headline — replace me.', 'This is placeholder content for Project 5. It shows how a project page looks with real text and images. Replace it from the admin dashboard with your project’s overview: what it is, who it is for and why it exists.', 'Sample text for Project 5. Describe the problem or question this project answers.', 'Sample text for Project 5. Walk through how you got from research to the final design — sketches, wireframes, testing, iterations.', 'Sample role — e.g. UX/UI designer & front-end developer', null, true, false, true, 4, '/placeholders/project-5.jpg', 'Project 5 — sample cover image', '{"bg":"#f5efe2","fg":"#0b0b0b","muted":"#6b6960","accent":"#a3121c","accent2":"#0b0b0b"}'::jsonb, 'flashlight')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['figma', 'react']::text[])
),
objs as (
  insert into public.project_objectives (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample objective one for Project 5', 0), ('Sample objective two', 1), ('Sample objective three', 2)) as v(body, ord)
),
contribs as (
  insert into public.project_contributions (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('Sample contribution — research', 0), ('Sample contribution — UX/UI design', 1), ('Sample contribution — front-end build', 2)) as v(body, ord)
),
outs as (
  insert into public.project_outcomes (project_id, kind, title, body, sort_order)
  select np.id, v.kind, v.title, v.body, v.ord from new_project np cross join (values ('deliverable', 'Sample deliverable — responsive website', null::text, 0), ('deliverable', 'Sample deliverable — design system', null::text, 1), ('outcome', 'Sample outcome', 'Replace with what the project achieved. Only add results you can stand behind.'::text, 2)) as v(kind, title, body, ord)
)
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select np.id, v.kind, v.url, v.alt, v.caption, v.ord from new_project np cross join (values ('wireframe', '/placeholders/project-5-wireframe.jpg', 'Project 5 — sample wireframe', 'Sample wireframe', 0), ('final_ui', '/placeholders/project-5-screen.jpg', 'Project 5 — sample screen', 'Sample final screen', 1)) as v(kind, url, alt, caption, ord);

-- Artlock  (draft)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Artlock', 'artlock', null, null, (select id from public.categories where slug = 'ux-ui'), 'Protecting digital work — product, brand & pitch.', 'Share the work. Keep it yours.', 'Artlock (a working title) is my graduation project — an app that helps digital creators protect their artwork: upload it and decide exactly how much of it the world gets to see.', 'How do you share digital work without giving it away? It can’t block a screenshot on another platform — so the goal is that when someone does screenshot the work, what they get comes out blurry.', null, 'Graduation project · UX/UI, brand, pitch', null, false, false, false, 10, '/placeholders/art-artlock.jpg', 'Artlock cover (placeholder artwork)', '{"bg":"#101114","fg":"#f2f2ee","muted":"#9a9a94","accent":"#d5ff45","accent2":"#9a8cff"}'::jsonb, 'blur')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['figma']::text[])
),
outs as (
  insert into public.project_outcomes (project_id, kind, title, body, sort_order)
  select np.id, v.kind, v.title, v.body, v.ord from new_project np cross join (values ('deliverable', 'Upload your work', null::text, 0), ('deliverable', 'Protected previews', null::text, 1), ('deliverable', 'Personalized watermarks', null::text, 2), ('deliverable', 'Restricted links', null::text, 3), ('deliverable', 'Access control', null::text, 4), ('deliverable', 'Ownership evidence', null::text, 5)) as v(kind, title, body, ord)
)
select 1 from new_project;

-- Mystery Hotel  (draft)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Mystery Hotel', 'mystery-hotel', null, null, (select id from public.categories where slug = 'interaction'), 'A browser horror escape room, built in React.', 'Check in. Try to check out.', 'A multi-room, puzzle-driven escape room that runs in the browser. Dark gothic horror: deep blacks, warm gold, candlelight and antique textures.', null, 'Level 1 — The Lobby: a puzzle chain with a code hidden in Roman numerals, an inventory and seven modal dialogs, with sound made through the Web Audio API.
Level 3 — The Forgotten Ballroom: the guests, the mirror and the music box.
Level 4 — The Clock: gear repair by drag and drop, clock hands with chimes, a hidden compartment.
Endless mode — Blackout: from round five you play with a flashlight that follows your cursor.', 'Game design, UI & front-end', null, false, false, false, 11, '/placeholders/art-mystery-hotel.jpg', 'Mystery Hotel cover (placeholder artwork)', '{"bg":"#0c0a08","fg":"#efe6d2","muted":"#9c907a","accent":"#c9a24a","accent2":"#e8261c"}'::jsonb, 'flashlight')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['react', 'javascript', 'css']::text[])
),
contribs as (
  insert into public.project_contributions (project_id, body, sort_order)
  select np.id, v.body, v.ord from new_project np cross join (values ('A persistent audio engine that survives moving between rooms', 0), ('A timer that carries on from room to room', 1), ('An animated level-select screen', 2), ('A cinematic dark-gold victory screen', 3)) as v(body, ord)
)
select 1 from new_project;

-- Admove  (draft)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Admove', 'admove', null, null, (select id from public.categories where slug = 'ux-ui'), 'A marketplace for moving LED-screen advertising.', 'Advertising that drives around town.', 'A two-sided marketplace: advertisers book vehicles carrying LED screens, and the operators who drive them earn from every booking. Egypt, Greater Cairo first. Advertiser app, driver app and admin dashboard. For a five-week visual identity project it became AIM — Advertising in Motion — where the LED screen becomes interactive when the vehicle stops.', null, null, 'UX/UI & visual identity', null, false, false, false, 12, '/placeholders/art-admove.jpg', 'Admove cover (placeholder artwork)', '{"bg":"#cfe2ff","fg":"#0b0b0b","muted":"#4b5568","accent":"#ff6a1a","accent2":"#2f5bff"}'::jsonb, 'ticker')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['figma', 'illustrator']::text[])
),
outs as (
  insert into public.project_outcomes (project_id, kind, title, body, sort_order)
  select np.id, v.kind, v.title, v.body, v.ord from new_project np cross join (values ('deliverable', 'Advertiser app', null::text, 0), ('deliverable', 'Driver app', null::text, 1), ('deliverable', 'Admin dashboard', null::text, 2)) as v(kind, title, body, ord)
)
select 1 from new_project;

-- Playground  (draft)
with new_project as (
  insert into public.projects (title, slug, project_type, target_audience, category_id, summary, headline, description, problem, process, role, client, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
  values ('Playground', 'playground', null, null, (select id from public.categories where slug = 'front-end'), 'Web toys, shaders and small experiments.', 'Small things, made for the fun of it.', 'Where I try things before they become projects — interfaces, motion and little web toys, mostly React and CSS, sometimes a shader.', null, null, 'Design & front-end', null, false, false, false, 13, '/placeholders/art-playground.jpg', 'Playground cover (placeholder artwork)', '{"bg":"#ffd2c2","fg":"#0b0b0b","muted":"#6a4a40","accent":"#2f5bff","accent2":"#a3121c"}'::jsonb, 'bounce')
  on conflict (slug) do nothing
  returning id
),
tools as (
  insert into public.project_tools (project_id, tool_id)
  select np.id, t.id from new_project np join public.tools t on t.slug = any (array['react', 'css', 'javascript', 'blender']::text[])
)
select 1 from new_project;

commit;
