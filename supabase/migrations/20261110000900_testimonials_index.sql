-- Janna portfolio — 9  index for testimonials.project_id (Supabase performance advisor)
create index if not exists testimonials_project_idx on public.testimonials (project_id);
