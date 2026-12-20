// Security + API tests for the database layer.
//
// Runs against a LOCAL Postgres prepared by supabase/tests/reset-local.sh (Supabase emulation +
// the real migrations + seed). Every check impersonates a visitor (anon), a signed-in
// non-admin, or the admin exactly the way Supabase does (SET ROLE + request.jwt.claims),
// so Row Level Security is what's being tested.
//
//   DATABASE_URL=postgres://postgres:postgres@localhost:5432/portfolio_test node --test supabase/tests/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const db = new pg.Client({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/portfolio_test' });

const ADMIN = '00000000-0000-4000-8000-000000000001';
const USER = '00000000-0000-4000-8000-000000000002';

// run `fn` as a Supabase role inside a transaction that is always rolled back
async function as(who, fn) {
  const role = who === 'anon' ? 'anon' : 'authenticated';
  const claims = who === 'anon' ? { role: 'anon' } : { role: 'authenticated', sub: who === 'admin' ? ADMIN : USER };
  await db.query('begin');
  try {
    await db.query(`set local role ${role}`);
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    // each statement gets a savepoint, so an expected refusal doesn't abort the rest of the test
    const q = async (sql, params) => {
      await db.query('savepoint s');
      try {
        const r = await db.query(sql, params);
        await db.query('release savepoint s');
        return r;
      } catch (err) {
        await db.query('rollback to savepoint s');
        throw err;
      }
    };
    return await fn(q);
  } finally {
    await db.query('rollback');
  }
}

// expect a query to be refused (permission / RLS / raised error)
async function refused(promise, pattern) {
  await assert.rejects(promise, (err) => {
    if (pattern) assert.match(err.message, pattern);
    return true;
  });
}

before(async () => {
  await db.connect();
  await db.query("insert into auth.users (id, email) values ($1, 'admin@example.com'), ($2, 'someone@example.com') on conflict do nothing", [ADMIN, USER]);
  await db.query('insert into public.admins (user_id, email) values ($1, $2) on conflict do nothing', [ADMIN, 'admin@example.com']);
  await db.query('delete from public.contact_messages');
});
after(async () => db.end());

// ── visitors ─────────────────────────────────────────────────────────────────

test('visitor sees only published projects', async () => {
  await as('anon', async (q) => {
    const { rows } = await q('select slug from public.projects order by sort_order');
    assert.deepEqual(rows.map((r) => r.slug), ['project-1', 'project-2', 'project-3', 'project-4', 'project-5']);
  });
});

test('visitor cannot see details of unpublished projects', async () => {
  await as('anon', async (q) => {
    const { rows } = await q("select o.* from public.project_outcomes o join public.projects p on p.id = o.project_id where p.slug = 'artlock'");
    assert.equal(rows.length, 0);
    const all = await q('select count(*)::int as n from public.project_outcomes');
    assert.equal(all.rows[0].n, 15); // 5 samples × 3
  });
});

test('portfolio_projects() returns the published projects with all their details', async () => {
  await as('anon', async (q) => {
    const { rows } = await q('select public.portfolio_projects() as data');
    const data = rows[0].data;
    assert.equal(data.length, 5);
    const w1 = data[0];
    assert.equal(w1.slug, 'project-1');
    assert.equal(w1.is_placeholder, true);
    assert.equal(w1.is_featured, true);
    assert.equal(w1.category.slug, 'web-design');
    assert.equal(w1.tools.length, 3);
    assert.equal(w1.created_by, undefined); // admin ids are not exposed
    assert.equal(w1.images.length, 2);
    assert.equal(w1.objectives.length, 3);
    assert.equal(w1.contributions.length, 3);
    assert.equal(w1.outcomes.length, 3);
  });
});

test('get_project(slug) returns a published project and nothing for a draft', async () => {
  await as('anon', async (q) => {
    const a = await q("select public.get_project('project-2') as p");
    assert.equal(a.rows[0].p.title, 'Project 2');
    const b = await q("select public.get_project('artlock') as p");
    assert.equal(b.rows[0].p, null);
  });
});

test('visitor reads the public profile, skills, services and settings', async () => {
  await as('anon', async (q) => {
    assert.equal((await q('select full_name from public.profile')).rows[0].full_name, 'Janna');
    assert.ok((await q('select * from public.skills')).rows.length >= 5);
    assert.equal((await q('select * from public.services')).rows.length, 3);
    assert.ok((await q('select * from public.site_settings')).rows.length >= 3);
    assert.equal((await q('select * from public.testimonials')).rows.length, 0);
  });
});

test('visitor cannot change anything', async () => {
  await as('anon', async (q) => {
    await refused(q("insert into public.projects (title, slug) values ('Hack', 'hack')"), /permission denied/);
    await refused(q("update public.projects set title = 'Hacked'"), /permission denied/);
    await refused(q('delete from public.projects'), /permission denied/);
    await refused(q("update public.profile set full_name = 'x'"), /permission denied/);
    await refused(q("insert into public.categories (name, slug) values ('x', 'x')"), /permission denied/);
  });
});

test('visitor cannot read contact messages or the admin list', async () => {
  await as('anon', async (q) => {
    await refused(q('select * from public.contact_messages'), /permission denied/);
    await refused(q('select * from public.admins'), /permission denied/);
  });
});

test('visitor can send a contact message, validated and rate limited', async () => {
  await as('anon', async (q) => {
    const ok = await q("select public.submit_contact_message('Ada', 'ada@example.com', 'Hello there', 'Hi', array['A website','UX/UI']) as id");
    assert.ok(ok.rows[0].id);
    await refused(q("select public.submit_contact_message('Ada', 'not-an-email', 'Hello')"), /valid email/);
    await refused(q("select public.submit_contact_message('', 'ada@example.com', 'Hello')"), /your name/);
    await refused(q("select public.submit_contact_message('Ada', 'ada@example.com', '   ')"), /write a message/);
    await q("select public.submit_contact_message('Ada', 'ada@example.com', 'Two')");
    await q("select public.submit_contact_message('Ada', 'ADA@example.com', 'Three')");
    await refused(q("select public.submit_contact_message('Ada', 'ada@example.com', 'Four')"), /wait a little/);
  });
});

test('visitor cannot call admin functions', async () => {
  await as('anon', async (q) => {
    await refused(q(`select public.save_project('{"title":"x","slug":"x"}'::jsonb)`), /permission denied|Only admins/);
    await refused(q('select public.admin_dashboard_stats()'), /permission denied|Only admins/);
    await refused(q("select public.reorder_rows('projects', '{}')"), /permission denied|Only admins/);
  });
});

test('visitor cannot upload or list storage files', async () => {
  await as('anon', async (q) => {
    await refused(q("insert into storage.objects (bucket_id, name) values ('portfolio', 'projects/x/thumbnail/a.jpg')"), /permission denied|row-level security/);
    assert.equal((await q('select * from storage.objects')).rows.length, 0);
  });
});

// ── signed in, but not an admin ──────────────────────────────────────────────

test('a signed-in user who is not an admin cannot change content', async () => {
  await as('user', async (q) => {
    await refused(q("insert into public.projects (title, slug) values ('Hack', 'hack')"), /row-level security/);
    const upd = await q("update public.projects set title = 'Hacked' returning id");
    assert.equal(upd.rows.length, 0);
    const del = await q('delete from public.projects returning id');
    assert.equal(del.rows.length, 0);
    assert.equal((await q('select * from public.contact_messages')).rows.length, 0);
    await refused(q(`select public.save_project('{"title":"x","slug":"x"}'::jsonb)`), /Only admins/);
    await refused(q('select public.admin_dashboard_stats()'), /Only admins/);
    await refused(q("insert into storage.objects (bucket_id, name) values ('portfolio', 'media/a.jpg')"), /row-level security/);
    await refused(q(`insert into public.admins (user_id) values ('${USER}')`), /permission denied/);
    const drafts = await q("select * from public.projects where slug = 'artlock'");
    assert.equal(drafts.rows.length, 0);
  });
});

// ── admin ────────────────────────────────────────────────────────────────────

test('admin sees drafts too, but the public list stays published-only', async () => {
  await as('admin', async (q) => {
    assert.equal((await q('select jsonb_array_length(public.portfolio_projects()) as n')).rows[0].n, 5);
    assert.equal((await q("select public.get_project('artlock') ->> 'title' as t")).rows[0].t, 'Artlock'); // preview
    assert.equal((await q('select count(*)::int as n from public.projects')).rows[0].n, 9);
    assert.equal((await q('select public.is_admin() as a')).rows[0].a, true);
  });
});

test('admin creates, updates and deletes a project with all its lists', async () => {
  await as('admin', async (q) => {
    const cat = (await q("select id from public.categories where slug = 'ux-ui'")).rows[0].id;
    const tools = (await q("select id from public.tools where slug in ('figma','react')")).rows.map((r) => r.id);
    const payload = {
      title: '  My real project  ', slug: 'my-real-project', summary: 'Short', description: 'Long', is_published: true,
      theme: { bg: '#000000' }, intro_style: 'blur', category_id: cat, tool_ids: tools,
      objectives: [{ body: 'Goal A' }, { body: 'Goal B' }], contributions: [{ body: 'Research' }],
      outcomes: [{ kind: 'deliverable', title: 'App' }, { kind: 'outcome', title: 'Launched', body: 'It shipped' }],
    };
    const id = (await q('select public.save_project($1::jsonb) as id', [JSON.stringify(payload)])).rows[0].id;
    const p = (await q('select public.get_project($1) as p', ['my-real-project'])).rows[0].p;
    assert.equal(p.title, 'My real project'); // trimmed
    assert.equal(p.category.slug, 'ux-ui');
    assert.equal(p.tools.length, 2);
    const stamp = (await q('select created_by, updated_by from public.projects where id = $1', [id])).rows[0];
    assert.equal(stamp.created_by, ADMIN); // the admin who made it is recorded
    assert.equal(p.objectives.length, 2);
    assert.equal(p.outcomes.length, 2);
    assert.ok(p.published_at);

    await q('select public.save_project($1::jsonb)', [JSON.stringify({ ...payload, id, title: 'Renamed', objectives: [{ body: 'Only goal' }], category_id: null })]);
    const p2 = (await q('select public.get_project($1) as p', ['my-real-project'])).rows[0].p;
    assert.equal(p2.title, 'Renamed');
    assert.equal(p2.objectives.length, 1);
    assert.equal(p2.category, null);
    assert.equal(p2.tools.length, 2);

    await q("insert into public.project_images (project_id, kind, storage_path, alt) values ($1, 'gallery', $2, 'shot')", [id, `projects/${id}/gallery/shot.jpg`]);
    await q('delete from public.projects where id = $1', [id]);
    assert.equal((await q('select count(*)::int as n from public.project_images where project_id = $1', [id])).rows[0].n, 0); // cascade
  });
});

test('admin manages categories, tools, skills, services, testimonials, settings and profile', async () => {
  await as('admin', async (q) => {
    await q("insert into public.categories (name, slug) values ('Motion', 'motion')");
    await q("insert into public.tools (name, slug, accent) values ('After Effects', 'after-effects', '#9999ff')");
    await q("insert into public.skills (name, group_name, level) values ('Typography', 'Design', 4)");
    await q("insert into public.services (title, description) values ('Brand identity', 'Logos and systems')");
    const t = await q("insert into public.testimonials (author_name, quote, is_published) values ('A client', 'Great work', true) returning id");
    assert.ok(t.rows[0].id);
    await q("update public.site_settings set value = '\"New title\"' where key = 'site_title'");
    await q("update public.profile set role_title = 'Designer' where id = 1");
    const r = await q('delete from public.profile returning id');
    assert.equal(r.rows.length, 0); // the profile can never be deleted
    assert.equal((await q("select role_title from public.profile")).rows[0].role_title, 'Designer');
  });
});

test('admin reads, updates and deletes messages', async () => {
  await as('admin', async (q) => {
    await q("select public.submit_contact_message('Grace', 'grace@example.com', 'Hi Janna')");
    const m = await q('select * from public.contact_messages');
    assert.ok(m.rows.length >= 1);
    const u = await q("update public.contact_messages set status = 'read' where email = 'grace@example.com' returning status");
    assert.equal(u.rows[0].status, 'read');
    const d = await q("delete from public.contact_messages where email = 'grace@example.com' returning id");
    assert.equal(d.rows.length, 1);
    const stats = (await q('select public.admin_dashboard_stats() as s')).rows[0].s;
    assert.equal(stats.projects, 9);
    assert.equal(stats.placeholders, 5);
  });
});

test('admin reorders projects', async () => {
  await as('admin', async (q) => {
    const ids = (await q("select id from public.projects where is_placeholder order by sort_order desc")).rows.map((r) => r.id);
    await q("select public.reorder_rows('projects', $1::uuid[])", [ids]);
    const first = (await q('select slug from public.projects order by sort_order limit 1')).rows[0].slug;
    assert.equal(first, 'project-5');
    await refused(q("select public.reorder_rows('admins', $1::uuid[])", [ids]), /cannot be reordered/);
  });
});

test('admin uploads to the known folders only', async () => {
  await as('admin', async (q) => {
    await q("insert into storage.objects (bucket_id, name) values ('portfolio', 'projects/abc/thumbnail/cover.jpg')");
    await q("insert into storage.objects (bucket_id, name) values ('portfolio', 'profile/me.jpg')");
    await refused(q("insert into storage.objects (bucket_id, name) values ('portfolio', 'secret/x.jpg')"), /row-level security/);
    await refused(q("insert into storage.objects (bucket_id, name) values ('portfolio', 'media/../x.jpg')"), /row-level security/);
    assert.equal((await q("select * from storage.objects where bucket_id = 'portfolio'")).rows.length, 2);
    const del = await q("delete from storage.objects where name = 'profile/me.jpg' returning id");
    assert.equal(del.rows.length, 1);
  });
});

// ── input validation in the database ─────────────────────────────────────────

test('the database rejects invalid content even from an admin', async () => {
  await as('admin', async (q) => {
    await refused(q("insert into public.projects (title, slug) values ('Bad', 'Bad Slug!')"), /check constraint/);
    await refused(q("insert into public.projects (title, slug, live_url) values ('Bad', 'bad-url', 'javascript:alert(1)')"), /check constraint/);
    await refused(q("insert into public.projects (title, slug, theme) values ('Bad', 'bad-theme', '[1,2]')"), /check constraint/);
    await refused(q(`insert into public.projects (title, slug) values ('${'x'.repeat(121)}', 'too-long')`), /check constraint/);
    await refused(q("insert into public.tools (name, slug, accent) values ('X', 'x-tech', 'red')"), /check constraint/);
    await refused(q("insert into public.project_images (project_id, kind) select id, 'gallery' from public.projects limit 1"), /check constraint/);
    await refused(q("insert into public.project_images (project_id, storage_path) select id, '../../etc/passwd' from public.projects limit 1"), /check constraint/);
    await refused(q("insert into public.projects (title, slug, start_date, end_date) values ('Dates', 'dates', '2026-05-01', '2026-01-01')"), /check constraint/);
  });
});

// ── relationships & referential integrity (Week 6 brief) ─────────────────────

test('deleting a category keeps its projects (category becomes empty)', async () => {
  await as('admin', async (q) => {
    const before = (await q("select count(*)::int as n from public.projects p join public.categories c on c.id = p.category_id where c.slug = 'ux-ui'")).rows[0].n;
    assert.ok(before > 0);
    await q("delete from public.categories where slug = 'ux-ui'");
    assert.equal((await q('select count(*)::int as n from public.projects')).rows[0].n, 9);
    assert.equal((await q('select count(*)::int as n from public.projects where category_id is null')).rows[0].n, before);
  });
});

test('deleting a project removes its images and project-tool links, not the tools', async () => {
  await as('admin', async (q) => {
    const id = (await q("select id from public.projects where slug = 'project-3'")).rows[0].id;
    const tools = (await q('select count(*)::int as n from public.tools')).rows[0].n;
    await q('delete from public.projects where id = $1', [id]);
    assert.equal((await q('select count(*)::int as n from public.project_images where project_id = $1', [id])).rows[0].n, 0);
    assert.equal((await q('select count(*)::int as n from public.project_tools where project_id = $1', [id])).rows[0].n, 0);
    assert.equal((await q('select count(*)::int as n from public.tools')).rows[0].n, tools);
  });
});

test('deleting a tool removes it from projects, not the projects', async () => {
  await as('admin', async (q) => {
    await q("delete from public.tools where slug = 'figma'");
    assert.equal((await q('select count(*)::int as n from public.projects')).rows[0].n, 9);
    assert.equal((await q("select count(*)::int as n from public.project_tools pt left join public.tools t on t.id = pt.tool_id where t.id is null")).rows[0].n, 0);
  });
});

test('changing a message status records which admin handled it', async () => {
  await as('admin', async (q) => {
    const id = (await q("select public.submit_contact_message('Lina', 'lina@example.com', 'Hello') as id")).rows[0].id;
    await q("update public.contact_messages set status = 'read' where id = $1", [id]);
    const m = (await q('select handled_by, handled_at from public.contact_messages where id = $1', [id])).rows[0];
    assert.equal(m.handled_by, ADMIN);
    assert.ok(m.handled_at);
  });
});

test('a foreign key must point at a real row', async () => {
  await as('admin', async (q) => {
    await refused(q("update public.projects set category_id = '00000000-0000-4000-8000-0000000000ff' where slug = 'project-1'"), /foreign key/);
    await refused(q("insert into public.project_tools (project_id, tool_id) select id, '00000000-0000-4000-8000-0000000000ff' from public.projects limit 1"), /foreign key/);
  });
});

test('projects_by_category and project_gallery return public data only', async () => {
  await as('anon', async (q) => {
    const ux = (await q("select public.projects_by_category('ux-ui') as d")).rows[0].d;
    assert.deepEqual(ux.map((p) => p.slug), ['project-2']); // the two UX/UI drafts stay hidden
    assert.equal((await q("select jsonb_array_length(public.project_gallery('project-1')) as n")).rows[0].n, 2);
    assert.equal((await q("select jsonb_array_length(public.project_gallery('artlock')) as n")).rows[0].n, 0);
  });
});

test('save_project stores project type and target audience', async () => {
  await as('admin', async (q) => {
    const id = (await q(`select public.save_project('{"title":"Typed","slug":"typed","project_type":" Mobile app ","target_audience":"Students"}'::jsonb) as id`)).rows[0].id;
    const r = (await q('select project_type, target_audience from public.projects where id = $1', [id])).rows[0];
    assert.equal(r.project_type, 'Mobile app');
    assert.equal(r.target_audience, 'Students');
  });
});
