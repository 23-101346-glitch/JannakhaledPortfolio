-- Janna portfolio — 14  LIVE SITES on jannakhaled.com subdomains, added as work
insert into public.tools (name, slug, kind, icon, logo_url, sort_order) values ('WordPress','wordpress','software','code','/tools/wordpress.svg',8) on conflict do nothing;
update public.tools set logo_url = '/tools/wordpress.svg' where slug = 'wordpress';
update public.projects set live_url = 'https://archive.jannakhaled.com' where slug = 'archive';
update public.projects set live_url = 'https://divehurghada.jannakhaled.com' where slug = 'dive-hurghada';
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'Egypt Fashion Week', 'egypt-fashion-week', 'A website for Egypt Fashion Week, opening on a hand-drawn night scene of a Cairo street leading to the pyramids.', 'An event website for Egypt Fashion Week. The landing screen is an illustrated, black-and-white Cairo street at night, with the pyramids at the end of it and a single Explore button.', 'Event website', (select id from public.categories where slug = 'web-design'), true, false, false, 10,
  '/placeholders/site-egyptfashionweek.jpg', 'Home page of Egypt Fashion Week', '{"bg":"#111111","fg":"#f4f1ea","muted":"#f4f1ea","accent":"#d9d2c2","accent2":"#f4f1ea"}'::jsonb, 'default', 'https://egyptfashionweek.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'egypt-fashion-week');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-egyptfashionweek.jpg', 'Home page of Egypt Fashion Week', 'Home page', 0 from public.projects p
where p.slug = 'egypt-fashion-week' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug = 'egypt-fashion-week' and t.slug = 'react' on conflict do nothing;
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'EventTix', 'eventtix', 'An event ticketing website for booking concerts, workshops, comedy shows and talks.', 'EventTix lets visitors discover events near them and book tickets: upcoming events, browsing by category (workshops, comedy, theatre, talks), and an English/Arabic language switch.', 'Ticket booking website', (select id from public.categories where slug = 'front-end'), true, false, false, 11,
  '/placeholders/site-eventtix.jpg', 'Home page of EventTix', '{"bg":"#2a0b3d","fg":"#ffffff","muted":"#ffffff","accent":"#e04fd6","accent2":"#ffffff"}'::jsonb, 'default', 'https://eventtix.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'eventtix');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-eventtix.jpg', 'Home page of EventTix', 'Home page', 0 from public.projects p
where p.slug = 'eventtix' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug = 'eventtix' and t.slug = 'react' on conflict do nothing;
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'GreenBasket', 'greenbasket', 'A fresh produce shop with playful 3D fruit and vegetables.', 'GreenBasket is an online shop for fresh vegetables and fruit, with a bold green-and-cream identity and 3D produce that moves through the page — from the strawberry in the logo to "the broccoli moche".', 'E-commerce website', (select id from public.categories where slug = 'web-design'), true, false, false, 12,
  '/placeholders/site-freshfood.jpg', 'Home page of GreenBasket', '{"bg":"#0b4a2a","fg":"#fff8ee","muted":"#fff8ee","accent":"#f4c94d","accent2":"#fff8ee"}'::jsonb, 'default', 'https://freshfood.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'greenbasket');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-freshfood.jpg', 'Home page of GreenBasket', 'Home page', 0 from public.projects p
where p.slug = 'greenbasket' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'Marilyn Monroe', 'marilyn-monroe', 'A historical character website about Marilyn Monroe, Hollywood icon of the 1950s.', 'A one-person tribute site about Marilyn Monroe, styled like a vintage scrapbook in cream and deep red. It walks through her story in sections: about, collage, timeline, quotes and music.', 'Tribute website', (select id from public.categories where slug = 'front-end'), true, false, false, 13,
  '/placeholders/site-historical.jpg', 'Home page of Marilyn Monroe', '{"bg":"#ede5d3","fg":"#3a0a0a","muted":"#3a0a0a","accent":"#8b0a0a","accent2":"#3a0a0a"}'::jsonb, 'default', 'https://historical.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'marilyn-monroe');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-historical.jpg', 'Home page of Marilyn Monroe', 'Home page', 0 from public.projects p
where p.slug = 'marilyn-monroe' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug = 'marilyn-monroe' and t.slug = 'react' on conflict do nothing;
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'Porsche 911', 'porsche-911', 'A student website project about Porsche and the 911, in black and racing yellow.', 'A brand website project about Porsche, built around the 911: an angled yellow-and-black hero, an about section on the company''s history, a shop and contact page.', 'Brand website', (select id from public.categories where slug = 'web-design'), true, false, false, 14,
  '/placeholders/site-porsche.jpg', 'Home page of Porsche 911', '{"bg":"#000000","fg":"#ffffff","muted":"#ffffff","accent":"#ffb800","accent2":"#ffffff"}'::jsonb, 'default', 'https://porsche.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'porsche-911');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-porsche.jpg', 'Home page of Porsche 911', 'Home page', 0 from public.projects p
where p.slug = 'porsche-911' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'Egyptian Heavy Industries', 'egyptian-heavy-industries', 'A one-page website presenting Egypt''s heavy industries to investors.', 'A one-page website for Egypt''s heavy industries — steel, cement, petrochemicals, automotive and shipbuilding — with sectors, statistics and an invest section, set against an illustrated industrial skyline at sunset.', 'One-page website', (select id from public.categories where slug = 'web-design'), true, false, false, 15,
  '/placeholders/site-industries.jpg', 'Home page of Egyptian Heavy Industries', '{"bg":"#14142a","fg":"#ffffff","muted":"#ffffff","accent":"#f08a3c","accent2":"#ffffff"}'::jsonb, 'default', 'https://industries.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'egyptian-heavy-industries');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-industries.jpg', 'Home page of Egyptian Heavy Industries', 'Home page', 0 from public.projects p
where p.slug = 'egyptian-heavy-industries' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug = 'egyptian-heavy-industries' and t.slug = 'wordpress' on conflict do nothing;
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'Breathe Easy', 'breathe-easy', 'An anxiety awareness campaign website for students and young adults in Egypt.', 'Breathe Easy helps students and young adults in Egypt understand anxiety, notice the early signs, and ask for help without shame. It is organised around three steps: know the signs, talk openly, find support.', 'Awareness campaign website', (select id from public.categories where slug = 'web-design'), true, false, false, 16,
  '/placeholders/site-anxiety.jpg', 'Home page of Breathe Easy', '{"bg":"#173a4d","fg":"#ffffff","muted":"#ffffff","accent":"#9fd3e8","accent2":"#ffffff"}'::jsonb, 'default', 'https://anxiety.portfolio.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'breathe-easy');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-anxiety.jpg', 'Home page of Breathe Easy', 'Home page', 0 from public.projects p
where p.slug = 'breathe-easy' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug = 'breathe-easy' and t.slug = 'wordpress' on conflict do nothing;
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'Diving Specials', 'diving-specials', 'A concept redesign for Diving Specials, an online scuba travel club in Munich.', 'Diving Specials offers hand-picked dive resorts and liveaboards worldwide at member prices. I redesigned their home page as a concept pitch: the page is a dive, with a depth gauge and a diver that sink as you scroll.', 'Website redesign', (select id from public.categories where slug = 'web-design'), true, false, false, 17,
  '/placeholders/site-divingspecials.jpg', 'Home page of Diving Specials', '{"bg":"#06203a","fg":"#f2f6f8","muted":"#f2f6f8","accent":"#3fd0c4","accent2":"#f2f6f8"}'::jsonb, 'default', 'https://divingspecials.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'diving-specials');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-divingspecials.jpg', 'Home page of Diving Specials', 'Home page', 0 from public.projects p
where p.slug = 'diving-specials' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'SKINÉ', 'skine', 'A luxury skincare online store for Egypt.', 'SKINÉ is an online skincare store for Egypt — cleansers, serums, moisturisers and sunscreen — with a shop, a journal and delivery across Egypt, in a calm, warm palette.', 'E-commerce website', (select id from public.categories where slug = 'web-design'), true, false, false, 18,
  '/placeholders/site-skine.jpg', 'Home page of SKINÉ', '{"bg":"#f6f1ea","fg":"#3b2a24","muted":"#3b2a24","accent":"#8a6a4f","accent2":"#3b2a24"}'::jsonb, 'default', 'https://ecommerce.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'skine');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-skine.jpg', 'Home page of SKINÉ', 'Home page', 0 from public.projects p
where p.slug = 'skine' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug = 'skine' and t.slug = 'wordpress' on conflict do nothing;
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style, live_url)
select 'UniVerse Festival', 'universe-festival', 'A university festival website: three days, one campus, endless ideas.', 'UniVerse is a three-day festival where Egypt''s university talents meet for creativity, technology, competition and culture at the EUI campus. The site covers the programme and registration.', 'Event website', (select id from public.categories where slug = 'web-design'), true, false, false, 19,
  '/placeholders/site-universityfestival.jpg', 'Home page of UniVerse Festival', '{"bg":"#0f2a4a","fg":"#ffffff","muted":"#ffffff","accent":"#f5b82e","accent2":"#ffffff"}'::jsonb, 'default', 'https://universityfestival.jannakhaled.com'
where not exists (select 1 from public.projects where slug = 'universe-festival');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', '/placeholders/site-universityfestival.jpg', 'Home page of UniVerse Festival', 'Home page', 0 from public.projects p
where p.slug = 'universe-festival' and not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug = 'universe-festival' and t.slug = 'wordpress' on conflict do nothing;

-- no case-study material yet for these four: hide them
update public.projects set is_published = false where slug in ('artlock', 'admove', 'mystery-hotel', 'playground');

-- contact email
update public.profile set email = 'janna2khaledeissa@gmail.com' where id = 1;

-- 3D work made in Blender
insert into public.categories (name, slug, sort_order) select '3D', '3d', 6 where not exists (select 1 from public.categories where slug = '3d');
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
select 'Drone', 'drone-3d', 'A 3D drone modelled and rendered in Blender.',
  'A quadcopter drone I modelled in Blender: an orange body with a camera, four ducted rotors on grey arms, and tail fins on two of the rings. The same model flies around this page.',
  '3D model', (select id from public.categories where slug = '3d'), true, false, false, 26,
  '/placeholders/3d-drone.jpg', 'Orange 3D drone hovering over a floor', '{"bg":"#2f2f2f","fg":"#ffffff","muted":"#cfcfcf","accent":"#e8641e","accent2":"#ffffff"}'::jsonb, 'default'
where not exists (select 1 from public.projects where slug = 'drone-3d');
insert into public.projects (title, slug, summary, description, project_type, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_url, thumbnail_alt, theme, intro_style)
select 'Potion Bottle', 'potion-bottle-3d', 'A glass bottle and cocktail still life, modelled and rendered in Blender.',
  'A still life I modelled and rendered in Blender: a square glass bottle with its stopper beside it, a martini glass with olives, on a pink tray — glass, liquid and soft studio light.',
  '3D model', (select id from public.categories where slug = '3d'), true, false, false, 27,
  '/placeholders/3d-potion.jpg', 'Glass bottle and martini glass on a pink tray', '{"bg":"#efe3f2","fg":"#2a1030","muted":"#6a4a70","accent":"#d65aa8","accent2":"#2a1030"}'::jsonb, 'default'
where not exists (select 1 from public.projects where slug = 'potion-bottle-3d');
insert into public.project_images (project_id, kind, url, alt, caption, sort_order)
select p.id, 'final_ui', v.url, v.alt, 'Blender render', 0 from public.projects p
join (values ('drone-3d','/placeholders/3d-drone.jpg','Orange 3D drone hovering over a floor'), ('potion-bottle-3d','/placeholders/3d-potion.jpg','Glass bottle and martini glass on a pink tray')) as v(slug,url,alt) on v.slug = p.slug
where not exists (select 1 from public.project_images i where i.project_id = p.id);
insert into public.project_tools (project_id, tool_id) select p.id, t.id from public.projects p, public.tools t where p.slug in ('drone-3d','potion-bottle-3d') and t.slug = 'blender' on conflict do nothing;
