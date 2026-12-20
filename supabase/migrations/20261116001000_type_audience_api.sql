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
