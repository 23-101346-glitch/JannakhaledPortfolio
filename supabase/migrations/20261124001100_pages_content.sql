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
