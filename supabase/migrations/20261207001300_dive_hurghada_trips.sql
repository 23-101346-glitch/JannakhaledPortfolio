-- ════════════════════════════════════════════════════════════════════════════
--  Janna portfolio — 13  DIVE HURGHADA + TRIPS
--   • Dive Hurghada: a concept redesign of a Hurghada dive centre's website, built and
--     sent to them as a pitch
--   • Trips: a mobile app design for booking activities in Sharm El-Sheikh
-- ════════════════════════════════════════════════════════════════════════════

insert into public.projects (
  title, slug, summary, headline, description, problem, process, target_audience, role, client, project_type,
  category_id, is_published, is_featured, is_placeholder, sort_order,
  thumbnail_url, thumbnail_alt, theme, intro_style, live_url
)
select
  'Dive Hurghada', 'dive-hurghada',
  'A concept redesign of the website for Dive Hurghada, a PADI dive centre in Hurghada.',
  'Enter the Red Sea.',
  E'Dive Hurghada is a PADI dive centre in Hurghada, running intro dives, daily boat diving, wreck trips, PADI courses and liveaboards.\nI redesigned their home page as a concept and built it as a working website, to pitch it to them.',
  E'The dive centre has the experience, the boat and the photos, but its website does not feel like diving in the Red Sea. A new visitor should feel the water first, then find the dive they want and its price without digging.',
  E'The page is a dive. As you scroll, a depth gauge on the side counts down the metres and a diver sinks with you, past fish and light rays.\nEach depth is a chapter: who they are, the numbers that matter (founded in 2010, PADI Elite Instructor awards, the 35 m boat), every dive with its price, the boat, and the marine life of the Red Sea.',
  'Tourists in Hurghada looking for a dive, from first-timers trying an intro dive to certified divers booking wrecks and liveaboards — and the dive centre itself: the pitch has to show them what their site could be.',
  'Concept, UX/UI design & front-end',
  'Dive Hurghada — unsolicited pitch',
  'Website redesign',
  (select id from public.categories where slug = 'web-design'),
  true, true, false, 1,
  '/placeholders/dive-hero.jpg', 'The Dive Hurghada home page: ENTER THE RED SEA over deep blue water with a diver',
  '{"bg": "#061a2c", "fg": "#f2f6f8", "muted": "#8fa6b5", "accent": "#3fd0c4", "accent2": "#f2f6f8"}'::jsonb,
  'default',
  'https://claude.ai/artifact/PKdkTKyzxfgHfQZToDxjDu'
where not exists (select 1 from public.projects where slug = 'dive-hurghada');

insert into public.project_objectives (project_id, body, sort_order)
select p.id, v.body, v.ord
from public.projects p,
  (values
    ('Make the first screen feel like going under the water.', 0),
    ('Show every dive, what it includes and what it costs, in one list.', 1),
    ('Use the centre''s own boat and underwater photos throughout.', 2)
  ) as v(body, ord)
where p.slug = 'dive-hurghada' and not exists (select 1 from public.project_objectives o where o.project_id = p.id);

insert into public.project_contributions (project_id, body, sort_order)
select p.id, v.body, v.ord
from public.projects p,
  (values ('Concept and pitch', 0), ('UX/UI design of the home page', 1), ('Front-end build in React', 2)) as v(body, ord)
where p.slug = 'dive-hurghada' and not exists (select 1 from public.project_contributions c where c.project_id = p.id);

insert into public.project_outcomes (project_id, kind, title, body, sort_order)
select p.id, v.kind, v.title, v.body, v.ord
from public.projects p,
  (values
    ('deliverable', 'Working home page', 'Scroll-driven dive with a live depth gauge', 0),
    ('deliverable', 'Dive list with prices', 'Intro, boat, wreck and night diving, snorkelling, PADI courses, liveaboards', 1),
    ('outcome', 'A pitch the centre can click through', 'Shared as a live link', 2)
  ) as v(kind, title, body, ord)
where p.slug = 'dive-hurghada' and not exists (select 1 from public.project_outcomes o where o.project_id = p.id);

insert into public.project_tools (project_id, tool_id)
select p.id, t.id from public.projects p, public.tools t
where p.slug = 'dive-hurghada' and t.slug in ('react', 'javascript', 'css')
on conflict do nothing;

insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, v.kind, v.url, v.alt, v.caption, v.ord
from public.projects p,
  (values
    ('final_ui', '/placeholders/dive-hero.jpg', 'ENTER THE RED SEA hero with a diver and the depth gauge', 'Hero — the dive starts at 0 m', 0),
    ('final_ui', '/placeholders/dive-about.jpg', 'A local dive centre with international standards, with underwater photos', 'Discover — who they are, in their own photos', 1),
    ('final_ui', '/placeholders/dive-choose.jpg', 'Key numbers and the Choose your dive section', 'The numbers that matter, then the dives', 2),
    ('final_ui', '/placeholders/dive-experiences.jpg', 'List of dives with prices', 'Every dive and its price in one list', 3),
    ('final_ui', '/placeholders/dive-boat.jpg', 'The Dive Hurghada boat section with photos of the decks', 'The boat', 4)
  ) as v(kind, url, alt, caption, ord)
where p.slug = 'dive-hurghada' and not exists (select 1 from public.project_images i where i.project_id = p.id);


insert into public.projects (
  title, slug, summary, headline, description, problem, process, target_audience, role, project_type,
  category_id, is_published, is_featured, is_placeholder, sort_order,
  thumbnail_url, thumbnail_alt, theme, intro_style, prototype_url
)
select
  'Trips', 'trips',
  'A mobile app for booking tourism activities in Sharm El-Sheikh: dives, snorkelling, boat trips, islands and safaris.',
  'Arrive a tourist. Leave a local.',
  E'Trips is a mobile app for booking activities in Sharm El-Sheikh — diving at Ras Mohammed, snorkelling at Tiran, boat trips, islands and desert safaris.\nI designed the app UI: futuristic and clean, with calm animations and an elegant, professional look.',
  E'Visitors to Sharm book activities through hotel desks, street sellers and chat messages. It is hard to compare trips, know what is included, or plan the days of a short stay.',
  E'The screens follow a visitor from arrival to the end of the stay: sign in, explore and book, then live with the booking.\nThree features go further than a booking app: a Smart Trip Planner that builds the days of the stay from its length, budget and what you love; Live Trip Intelligence, which shows conditions and updates for each booked trip; and the Trips Passport, a set of stamps and achievements earned after each completed trip.',
  'Tourists in Sharm El-Sheikh, from first-time visitors to divers coming back, who want to plan and book activities from their phone.',
  'UX/UI design',
  'Mobile app design',
  (select id from public.categories where slug = 'ux-ui'),
  true, true, false, 2,
  '/placeholders/trips-cover.jpg', 'Three Trips app screens: welcome, home and explore',
  '{"bg": "#06181e", "fg": "#ffffff", "muted": "#9db4ba", "accent": "#e7d7bd", "accent2": "#3fd0c4"}'::jsonb,
  'default',
  'https://claude.ai/artifact/6LWEDrWtAjhN7NPW93dJcy'
where not exists (select 1 from public.projects where slug = 'trips');

insert into public.project_objectives (project_id, body, sort_order)
select p.id, v.body, v.ord
from public.projects p,
  (values
    ('Let visitors find, compare and book an activity in a few taps.', 0),
    ('Help them plan the days of a short stay, not just one trip.', 1),
    ('Keep them informed once a trip is booked.', 2)
  ) as v(body, ord)
where p.slug = 'trips' and not exists (select 1 from public.project_objectives o where o.project_id = p.id);

insert into public.project_contributions (project_id, body, sort_order)
select p.id, v.body, v.ord
from public.projects p,
  (values ('UX flows from sign in to booking', 0), ('UI design of every screen', 1), ('Smart Trip Planner, Live Trip Intelligence and Trips Passport', 2)) as v(body, ord)
where p.slug = 'trips' and not exists (select 1 from public.project_contributions c where c.project_id = p.id);

insert into public.project_outcomes (project_id, kind, title, body, sort_order)
select p.id, v.kind, v.title, v.body, v.ord
from public.projects p,
  (values
    ('deliverable', '14 app screens', 'Welcome, home, explore, booking, my trips, profile and more', 0),
    ('deliverable', 'Three signature features', 'Smart Trip Planner, Live Trip Intelligence, Trips Passport', 1),
    ('deliverable', 'Clickable prototype', 'Every screen can be played through', 2)
  ) as v(kind, title, body, ord)
where p.slug = 'trips' and not exists (select 1 from public.project_outcomes o where o.project_id = p.id);

insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, v.kind, v.url, v.alt, v.caption, v.ord
from public.projects p,
  (values
    ('final_ui', '/placeholders/trips-cover.jpg', 'Welcome, home and explore screens', 'Welcome, home and explore', 0),
    ('final_ui', '/placeholders/trips-planner-passport.jpg', 'Smart Trip Planner and Trips Passport screens', 'Smart Trip Planner and Trips Passport', 1),
    ('final_ui', '/placeholders/trips-home.jpg', 'The home screen with a featured Ras Mohammed trip', 'Home — where to today?', 2),
    ('final_ui', '/placeholders/trips-passport.jpg', 'The Trips Passport with stamps for completed trips', 'Trips Passport — a stamp for every trip', 3)
  ) as v(kind, url, alt, caption, ord)
where p.slug = 'trips' and not exists (select 1 from public.project_images i where i.project_id = p.id);

update public.projects set sort_order = case slug
  when 'archive' then 0 when 'dive-hurghada' then 1 when 'trips' then 2 when 'artlock' then 3
  when 'admove' then 4 when 'mystery-hotel' then 5 when 'playground' then 6 else sort_order end
where slug in ('archive', 'dive-hurghada', 'trips', 'artlock', 'admove', 'mystery-hotel', 'playground');
