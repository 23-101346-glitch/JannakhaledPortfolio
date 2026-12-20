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
