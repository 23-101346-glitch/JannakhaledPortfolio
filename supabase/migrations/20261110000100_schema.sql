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
