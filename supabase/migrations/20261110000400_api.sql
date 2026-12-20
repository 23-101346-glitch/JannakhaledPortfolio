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
