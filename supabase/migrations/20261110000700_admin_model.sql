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
