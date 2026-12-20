# Janna — Portfolio

React + Vite + React Router. Custom WebGL water hero (Three.js shaders), GSAP (ScrollTrigger, Flip) for
scroll choreography and page transitions, Lenis smooth scroll, matter-js physics for the toolbox.

Pages (10 + templates): `/` home · `/work` all projects (filter + list/grid) · `/about` · `/services` · `/process` ·
`/toolbox` · `/index` (every project in one table) · `/faq` · `/colophon` · `/contact` — plus the `/work/:slug`
case-study template, a 404 and the **`/admin` dashboard**.

Every page reads its own words from the Supabase **`pages`** table (menu label, heading, intro, extra copy and the
browser-tab title), the Process page reads **`process_steps`**, the FAQ reads **`faqs`**, and the rest come from
projects, services, tools, skills, profile and links. The menu and the footer list are built from `pages` too.

**Content lives in Supabase** (projects, images, categories, tools, skills, services, testimonials,
profile, links, contact messages, settings) and is managed from `/admin`. Setup, security, the API,
Postman and how to replace the sample projects: **[docs/SETUP.md](docs/SETUP.md)**. Database diagram: `docs/erd.png`.
It's a single-page app: when you deploy, every URL must serve `index.html`.
`vercel.json` (Vercel) and `public/_redirects` (Netlify) already do that.

```bash
npm install
npm run dev      # local dev
npm run build    # production build in /dist
```

## Structure

```
src/
  App.jsx / App.css            routes, Lenis + ScrollTrigger wiring, preloader, cursor
  main.jsx                     BrowserRouter (VITE_ROUTER=memory → MemoryRouter for a single-file preview)
  index.css                    tokens (colors, fonts, gutter)
  data/PortfolioContext.jsx    loads the public content from Supabase once and shares it
  data/portfolio.js            maps database rows to what the components draw (chapters, colours, covers…)
  data/fallback.json           sample content shown only when Supabase isn't configured (generated)
  data/site.js                 menu pages + their preview images (and defaults while loading)
  lib/supabase.js              the client (URL + anon key only), media URLs, friendly errors
  lib/api/content.js           public reads + contact form
  lib/api/admin.js             dashboard API: CRUD, save_project, uploads/deletes in Storage
  admin/                       the dashboard (login, protected routes, all editors)
  data/about.js                ← home "Hello" statement, process steps, skills, "bits of me" cards, philosophy
  lib/reveal.js                tells a page when the preloader / transition has uncovered it
  lib/useEntrance.js           plays a page's entrance at that moment
  pages/
    Home/                      hero → work folder → hello → spotlight → process → skills → toolbox → bits of me
    WorkPage/                  archive: list (cover follows cursor) / grid (tilt cards), filters re-flow with Flip
    CaseStudy/                 one template, a different world per project (theme + intro: blur / flashlight / ticker / bounce)
    About/  Contact/  NotFound/
  lib/
    WaterEffect.js             renderer, ripple sim, pane transform, pointer/touch mapping
    waterShaders.js            sim, frosted-glass bake, final shader (line drawing + glass pane)
    drawHeroArt.js             "WEB DESIGNER" + copy on a transparent canvas (sits on the glass)
  components/
    BackgroundLines/           page-wide topographic lines (fixed, behind everything)
    Nav/                       fixed bar (logo, page crumb, Let's talk, Menu) + the full-screen menu
    PageTransition/            panel sweep between pages; project images grow into their case study
    TLink/                     internal link that travels with a page transition
    Preloader/                 first-visit counter
    Cursor/                    ring that trails the pointer, shows a word over [data-cursor] elements
    Intro/ Spotlight/ Process/ Skills/ Personality/   the new home sections
    Hero/                      glass pane, scroll shrink, tool words motion, mode logic
    HeroMarquee/               the two infinite phrases that loop above the shrinking pane
    HeroMinimal/               clean DOM version of the same hero content
    ModeSwitch/                "WHY HIRE ME?" creative/minimal switch
    Work/                      pinned scroll sequence (projects flow on a curved 3D ribbon, then drop into the folder) → folder opens into a 3D carousel
    Tools/                     a red toolbox: tools fly out with gravity, pile up, drag / throw; click a tool for details, the box to tip them out again
    Footer/                    contact
```

## Replacing the placeholders

- **Projects, tools, skills, services, testimonials, profile, links:** all edited in the dashboard at `/admin`
  (see [docs/SETUP.md](docs/SETUP.md) §6–7). Project 1–5 are clearly-marked sample projects to replace.
- **Hero type:** edit `drawHeroArt.js` (the canvas stays transparent; the line drawing shows through).
  Keep `HeroMinimal.jsx` in sync so both modes show the same content.
- **Marquee phrases:** text in `HeroMarquee.jsx`; colours, size, position and speed in `HeroMarquee.css`.
- **Background lines:** `src/lib/contourLines.js` — shared by the page background and the water hero.
  Loop size = `contourScale()`, colour = `CONTOUR_INK`, line count = `terrain(q) * 6.5`,
  speed = `uLineTime * 0.018`, strength = `line * 0.3`. They animate in creative mode and hold still in minimal mode.
- **Hero → Work film strip:** one scroll-driven story in `Work.jsx`. It starts inside the hero's shrink
  (`enterAt` in `FILM`), travels a screen-space route (`FILM.path`, x/y as shares of the viewport from its centre),
  curves round and feeds down through the folder opening, then the covers rise and the folder settles.
  Strip look (dark film, sprocket holes, sheen) = `.workfolder-film*` in `WorkFolder.css`;
  opening animation = `openFolder` in `Work.jsx`.
- **Artwork images:** `src/assets/art/` holds 12 placeholder studio renders. Projects without an uploaded
  cover borrow one of them; the other eight ride the film strip and rest deep in the folder (`data/artworks.js`).
  Replace the files (or the imports) with your own artwork.
- **Tools:** dashboard → Tools & tech (upload each official logo; `level` 1–5 shows the skill meter).
  Physics feel (gravity, bounce, friction) is at the top of `Tools.jsx`; toolbox size is `.toolbox` in `Tools.css`.
- **WITHOUT ME? button:** `components/ModeSwitch/` — fixed bottom-left; at the top of the page it's scaled up
  and centred, and scrolling docks it (`end` of its ScrollTrigger = how far you scroll). The words link to
  `#contact`; the small switch still flips creative ↔ minimal. The footer's handwritten note + arrow is in `Footer.jsx`.
- **Email / socials:** dashboard → Profile & links (used by the menu, contact page and footer).

## Tuning the water

| What | Where |
| --- | --- |
| Clear-area size | `uRadius` in `WaterEffect.resize()` |
| How fast the frost heals | `mask * 0.992 - 0.0028` in `simFragment` |
| Cursor ripple strength | `p.force * 0.018` in `WaterEffect.stepSim()` |
| Droplet size | `uCell` in `WaterEffect.resize()` |
| Frost refraction / blur | `n * 0.05` and `bias = frost * 3.4` in `renderFragment` |
| Shrink size / tilt / timing | `paneAt()` in `Hero.jsx` |

## WHY HIRE ME? switch

- **On (default) — creative:** water hero, scroll-pinned shrink, scroll reveals, parallax, smooth scroll.
- **Off — minimal:** a completely still site. The water clears in ~0.5s and the WebGL loop stops;
  no pinning, no reveals, no parallax, no hover drift, native scrolling. "Selected work" appears as
  a plain heading above the projects.

The mode lives in `App.jsx` (`creative`) and is passed to Hero, Work and Footer. Switch timings are in
`handleToggle` in `Hero.jsx`.

Falls back to the static artwork if WebGL is unavailable; respects `prefers-reduced-motion`.

- **Case studies** are built from each project's fields: overview, question, objectives, process, role,
  deliverables, outcomes, tools and gallery. Empty sections are skipped; for real projects the gaps are listed on
  a "still being written" note. Nothing is invented.
- **The contact form** saves to the `contact_messages` table (validated + rate limited) and shows up in
  dashboard → Messages. Without Supabase configured it falls back to opening the visitor's email app.
