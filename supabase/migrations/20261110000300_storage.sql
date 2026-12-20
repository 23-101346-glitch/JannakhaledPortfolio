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
