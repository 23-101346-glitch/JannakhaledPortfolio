# Portfolio platform — setup & walkthrough

This guide covers everything after the code: your Supabase project, your admin account, putting content in, testing the API and swapping the sample projects for real ones.

> **The two keys rule.** The website only ever uses the **Project URL** and the **anon public key**. Both are safe to be public. All the protection comes from the database rules (Row Level Security). The **service_role key** must never go into the site, `.env`, Postman or a chat.

---

> **Already done for you:** the Supabase project **janna-portfolio** (Frankfurt) exists with every migration and the sample content applied, and `.env` points at it. Supabase's security advisor reports no issues. **You only need steps 3 and 4.** Steps 1–2 are kept for setting up a fresh copy.

## 1. Create the Supabase project

1. Sign in at [supabase.com](https://supabase.com) → **New project**.
2. Pick a name (for example `janna-portfolio`), a strong database password (save it in your password manager) and the region closest to you (for Egypt: Frankfurt, *eu-central-1*).
3. Wait about a minute for it to start.

## 2. Create the tables, security rules, storage and sample content

1. In your project, open **SQL Editor → New query**.
2. Open `supabase/setup-all.sql` from this project, copy **all** of it, paste it in and press **Run**.
   - It runs the ten migrations in order (schema → security → storage → API → live notifications → private checks → admin data model → private contact form → index → project type, audience and by-category API) and then the seed.
   - If you'd rather go step by step, run the files in `supabase/migrations/` in name order, then `supabase/seed.sql`.
3. Check **Table Editor**: you should see `projects` with 9 rows. Project 1–5 are published samples. Artlock, Mystery Hotel, Admove and Playground are unpublished drafts.
4. Check **Storage**: you should see a bucket called `portfolio`.

Running the seed again is safe, because rows that already exist are skipped.

## 3. Lock down sign-ups

Only you should be able to have an account.

**Authentication → Sign In / Providers → Email**: turn **off** “Allow new users to sign up”.

Even if someone did sign up, they couldn't change anything. Only accounts in the `admins` table can, and the database checks that on every request.

## 4. Create your admin account

1. **Authentication → Users → Add user → Create new user**. Enter your email and a strong password, and tick “Auto confirm user”.
2. **SQL Editor → New query**, paste this with your email in it, then **Run**:

   ```sql
   insert into public.admins (user_id, email)
   select id, email from auth.users where email = 'you@example.com';
   ```

3. To check it worked: `select * from public.admins;` should show one row.

To remove an admin later: `delete from public.admins where email = '…';`

## 5. Connect the website

1. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
2. In the project folder, copy `.env.example` to `.env` and paste both values in:

   ```bash
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

3. Run `npm install`, then `npm run dev`. The site now reads from Supabase.
4. When you deploy (Vercel, Netlify…), add the same two variables in the host's **Environment Variables** settings and redeploy.

If the two values are missing, the public site still works. It shows the bundled copy of the sample content (`src/data/fallback.json`), and `/admin` explains what's missing.

## 6. The dashboard

Open **`/admin`** (for example `http://localhost:5173/admin`) and sign in with the account from step 4.

| Page | What you do there |
| --- | --- |
| **Dashboard** | Summary cards (published, drafts, unread messages, categories, tools, images…) and recent activity. |
| **Projects** | Search, filter by category or status, sort; publish/unpublish and feature switches, ↑↓ to set the order on the site, View, Edit, Delete. |
| **Project editor** | Title, slug, summary, headline, role, client, project type, target audience, dates · overview, problem, process · objectives, contributions, deliverables & outcomes · category & tools · cover image + gallery (wireframes, final UI, process) with captions, alt text, reordering and delete · page colours + case-study opening style · live/prototype/code links · Published / Featured / Sample switches. |
| **Categories** | The Work-page filters, with the number of projects in each. Deleting one keeps its projects (they become “Uncategorised”). |
| **Tools** | The toolbox: logo upload, colour, level, show/hide. |
| **Skills** | The moving skills band. |
| **Services** | “What I can do for you” on About. |
| **Testimonials** | Real quotes only. The section stays hidden until one is published. |
| **Profile & links** | Name, role, headline, bio, email, portrait, CV link, and your profile links (Behance, LinkedIn…). |
| **Messages** | Contact-form inbox: open it (it's marked read), change its status, reply by email, delete. New messages pop up while the dashboard is open, and the sidebar shows an unread count. |
| **Media library** | Upload, copy the link of, or delete general images, and see the files in the profile, logo and testimonial folders. |
| **Settings** | Site title, search description, fallback email, and switches for the sample labels, services and testimonials. |

### Adding a project
1. **Projects → New project**. Fill in the title (the slug fills itself in) and as much as you have. Empty sections are just left out of the case study. For real projects, the missing parts are listed under “Still being written”.
2. **Save**. Saving the first time unlocks the image uploads.
3. **Cover / thumbnail → Upload**. Portrait images (about 4:5) look best.
4. **Gallery → choose a type (Wireframe / Final UI / Process / Gallery) → Upload images**. You can pick several files at once. Then add captions and alt text (they save when you click away), and use ← → to reorder.
5. Tick **Published** and **Save**. It's now live on `/work` and the home page.
6. To check a draft before publishing, use **Preview draft ↗**. Only you can see it, because you're signed in.

### Editing / deleting
- Change anything and press **Save**. The bar at the bottom shows if you have unsaved changes.
- **Delete project** removes the project, all its lists **and its uploaded files** from Storage. Deleting a gallery image or replacing a cover also removes the old file.

### Uploads
- Images only (JPG, PNG, WebP, GIF, AVIF, SVG), up to 10 MB each. The dashboard checks this first, and the storage bucket enforces it again.
- File names are cleaned up automatically, for example `My Photo (1).JPG` becomes `1731…-a1b2-my-photo-1.jpg`.

## 7. Replacing the sample projects (Project 1–5)

The samples are clearly marked: `is_placeholder = true`, a **Sample project** badge on the site, and grey placeholder images that say *SAMPLE*.

For each real project you finish, pick one way:

- **Reuse a sample.** Open *Website N*, replace the title, slug, text and lists, upload the real cover and screens, **delete the sample images** in the gallery, untick **Sample project**, and Save.
- **Start fresh.** Create a new project, publish it, then unpublish or delete one of the samples.

Your four drafts (Artlock, Mystery Hotel, Admove, Playground) already hold the real information you gave me. When one is ready, add its images, fill in the gaps, and tick **Published**.

When no samples are left, the dashboard's yellow notice goes away. You can also hide the badges any time under **Settings**.

## 7b. Where the images live (Supabase Storage)

Bucket **`portfolio`** (public to view, admin-only to change), organised like this:

| Folder | What goes there | Filled by |
| --- | --- | --- |
| `projects/<project id>/thumbnail/` | The project's cover | Project editor → Cover / thumbnail |
| `projects/<project id>/gallery/` | Wireframes, final UI, process and gallery images | Project editor → Gallery |
| `profile/` | Your portrait | Profile & links |
| `tools/` | Tool logos | Tools |
| `testimonials/` | Testimonial photos | Testimonials |
| `media/` | Anything else (general project assets) | Media library |

**Status right now:** the bucket and its rules exist, but it holds no files yet. The sample projects (Project 1–5) use clearly-marked placeholder pictures that ship with the website (`public/placeholders/`), not Storage. Every image you upload through the dashboard goes into the folders above and is linked to its database record automatically; deleting the record or replacing the image removes the old file.

## 8. Testing the API with Postman

The files are in `docs/postman/`:

- `Janna Portfolio.postman_collection.json`: 81 requests in 8 folders (Auth · Public · Security checks · Projects · Categories/Tools/Skills/Services/Testimonials · Profile/Links/Settings/Messages · Storage · Sign out), each with tests.
- `Janna Portfolio.postman_environment.json`: `base_url`, `anon_key` and `admin_email` are already filled in.

1. In Postman: **Import** both JSON files, then select the **Janna Portfolio** environment.
2. Type the admin password into `admin_password` (it is never saved in the file).
3. Run **1. Auth → Sign in (admin)**. It saves `access_token`, which lasts one hour.
4. Run the whole collection: right-click the collection → **Run**. The upload requests send a small built-in SVG, so no file has to be picked.

The *Security checks* folder confirms that visitors **can't** read messages, change projects or the profile, open drafts, call admin functions or upload files.

Every test cleans up after itself: it creates its own rows and files, then deletes them, and puts the profile back the way it was.

From the terminal:

```bash
npx newman run "docs/postman/Janna Portfolio.postman_collection.json" \
  -e "docs/postman/Janna Portfolio.postman_environment.json" --working-dir .
```

### The API at a glance
All requests send the header `apikey: <anon key>`. Admin requests also send `Authorization: Bearer <access_token>`.

| What | How |
| --- | --- |
| Log in | `POST /auth/v1/token?grant_type=password` `{email, password}` |
| Published projects + details | `POST /rest/v1/rpc/portfolio_projects` |
| One project | `POST /rest/v1/rpc/get_project` `{p_slug}` |
| Projects by category | `POST /rest/v1/rpc/projects_by_category` `{p_category}` (the category's slug), or `GET /rest/v1/projects?category_id=eq.<id>` |
| Categories | `GET /rest/v1/categories?select=*,projects(count)` |
| A project's gallery | `POST /rest/v1/rpc/project_gallery` `{p_slug}`, or `GET /rest/v1/project_images?project_id=eq.<id>` |
| Any table (read) | `GET /rest/v1/<table>?select=*` (filters: `col=eq.value`, `order=col.asc`) |
| Create / update / delete | `POST`, `PATCH ?id=eq.<id>`, `DELETE ?id=eq.<id>` on `/rest/v1/<table>` (admins only) |
| Save a project and its lists in one go | `POST /rest/v1/rpc/save_project` `{payload}` |
| Reorder | `POST /rest/v1/rpc/reorder_rows` `{p_table, p_ids}` |
| Dashboard numbers | `POST /rest/v1/rpc/admin_dashboard_stats` |
| Contact form | `POST /rest/v1/rpc/submit_contact_message` `{p_name, p_email, p_message, p_subject?, p_topics?}`. Validated, and limited to 3 per address per 10 min and 30 per hour in total. |
| Upload | `POST /storage/v1/object/portfolio/<folder>/<file>` (admins only) |
| List / delete files | `POST /storage/v1/object/list/portfolio` · `DELETE /storage/v1/object/portfolio` `{prefixes:[…]}` |
| Public image link | `GET /storage/v1/object/public/portfolio/<path>` |

Tables: `projects`, `categories`, `tools`, `project_tools`, `project_images`, `project_objectives`, `project_contributions`, `project_outcomes`, `profile`, `social_links`, `skills`, `services`, `testimonials`, `contact_messages`, `site_settings`, `admins`.

## 9. How the security works

- **Row Level Security is on for every table.**
  - Visitors (`anon`) can only read what's meant to be public: published projects and their details, visible skills and links, published services and testimonials, public settings, and the profile.
  - Visitors **can't read** contact messages or the admin list.
  - They can only *send* a message, through a function that validates and rate-limits it.
- **Writes need an admin.** Every insert, update and delete policy calls `public.is_admin()`, which checks that the signed-in user is in `public.admins`. A signed-in user who isn't an admin can do no more than a visitor.
- **Admin functions check too.** `save_project`, `reorder_rows` and `admin_dashboard_stats` refuse anyone who isn't an admin. `reorder_rows` only accepts a fixed list of tables.
- **Storage:**
  - Anyone can view files through public links.
  - Only admins can upload, replace, list or delete files.
  - Uploads are restricted to the folders `projects/ profile/ tools/ testimonials/ media/`, to image or PDF types, and to 10 MB.
- **Input is validated twice:**
  - In the dashboard, next to each field.
  - In the database, with constraints on slugs, `http(s)` links only (so a `javascript:` link is refused), hex colours, emails, lengths, dates and safe storage paths. Control characters are stripped from text.
- The profile row can't be deleted. Projects keep a `published_at` date.
- The dashboard pages are hidden from non-admins, but **that's not what protects the data**. The database refuses every request that isn't allowed.

## 10. Database diagram

`docs/erd-core.png` (the seven entities from the Week 6 brief) and `docs/erd.png` (full schema), with `.svg` versions and `.mmd` sources. PK = primary key, FK = foreign key, UK = unique. The full technical write-up (data dictionary, CRUD matrix, delete rules) is the “Portfolio Admin Dashboard – Database & CRUD Technical Documentation” doc.

- One **category** has many projects (`projects.category_id`); one **project** has many images, objectives, contributions and outcomes.
- Projects and **tools** are many-to-many through the junction table `project_tools`.
- **Admins** are recorded on the projects they create/edit (`created_by`, `updated_by`) and the messages they handle (`handled_by`).
- **Testimonials** can point at a project.
- **Admins** point at Supabase's `auth.users`.
- Files live in the `portfolio` storage bucket. The records store their paths, for example `projects/<project id>/gallery/…`.

## 11. For developers

```bash
npm run db:build       # regenerate supabase/seed.sql, src/data/fallback.json and supabase/setup-all.sql from supabase/seed/data.mjs
npm run db:test        # security tests against a local Postgres (see supabase/tests/)
npm run postman:build  # regenerate the Postman collection
```

`supabase/tests/` holds **test-only** tools:
- A Supabase emulation for plain Postgres.
- `reset-local.sh`.
- 25 database tests (security + referential integrity).
- `mock-supabase.mjs`, a small local stand-in for Auth, REST and Storage. It was used to run the dashboard and the Postman collection end-to-end. Never deploy it.
