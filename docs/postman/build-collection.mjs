// node docs/postman/build-collection.mjs → writes the Postman collection + environment
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const anonHeaders = [
  { key: 'apikey', value: '{{anon_key}}' },
  { key: 'Authorization', value: 'Bearer {{anon_key}}' },
];
const adminHeaders = [
  { key: 'apikey', value: '{{anon_key}}' },
  { key: 'Authorization', value: 'Bearer {{access_token}}' },
];
const json = { key: 'Content-Type', value: 'application/json' };
const ret = { key: 'Prefer', value: 'return=representation' };

const urlOf = (raw) => {
  const [pathPart, query] = raw.split('?');
  const u = { raw: `{{base_url}}${raw}`, host: ['{{base_url}}'], path: pathPart.split('/').filter(Boolean) };
  if (query) u.query = query.split('&').map((kv) => { const i = kv.indexOf('='); return { key: kv.slice(0, i), value: kv.slice(i + 1) }; });
  return u;
};

function req(name, method, path, { admin = false, body, tests = [], headers = [], description, pre, file } = {}) {
  const h = [...(admin ? adminHeaders : anonHeaders), ...headers];
  if (body !== undefined && !h.some((x) => x.key === 'Content-Type')) h.push(json);
  const item = { name, request: { method, header: h, url: urlOf(path) } };
  if (description) item.request.description = description;
  if (body !== undefined) item.request.body = { mode: 'raw', raw: typeof body === 'string' ? body : JSON.stringify(body, null, 2) };
  if (file) item.request.body = { mode: 'file', file: { src: file } };
  const event = [];
  if (pre) event.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: pre } });
  if (tests.length) event.push({ listen: 'test', script: { type: 'text/javascript', exec: tests } });
  if (event.length) item.event = event;
  return item;
}

const status = (...codes) => `pm.test('status ${codes.join(' or ')}', () => pm.expect(pm.response.code).to.be.oneOf([${codes.join(', ')}]));`;
const folder = (name, item, description) => ({ name, description, item });

const collection = {
  info: {
    name: 'Janna Portfolio — Supabase API',
    description:
      'Every API the portfolio uses: Auth, the REST API for each table, the RPC functions and Storage.\n\n' +
      '1. Import this collection and **Janna Portfolio.postman_environment.json**.\n' +
      '2. In the environment set `base_url` (your Supabase project URL), `anon_key`, `admin_email` and `admin_password`.\n' +
      '3. Run **Auth → Sign in (admin)** first — it saves `access_token` for the admin requests.\n' +
      '4. Run the whole collection with the Runner (or `npx newman run …`). The negative tests prove that visitors and non-admins are refused.\n\n' +
      'Never put the service_role key in here: everything works with the public anon key + your admin login, because Row Level Security decides what each user may do.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [{ key: 'run', value: '' }],
  event: [{ listen: 'prerequest', script: { type: 'text/javascript', exec: ["if (!pm.collectionVariables.get('run')) pm.collectionVariables.set('run', String(Date.now()).slice(-7));"] } }],
  item: [
    folder('1. Auth', [
      req('Sign in (admin)', 'POST', '/auth/v1/token?grant_type=password', {
        body: { email: '{{admin_email}}', password: '{{admin_password}}' },
        tests: [status(200), "const j = pm.response.json(); pm.environment.set('access_token', j.access_token); pm.test('got a token', () => pm.expect(j.access_token).to.be.a('string'));"],
        description: 'Email + password login. Saves the access token (valid for 1 hour) into the environment.',
      }),
      req('Current user', 'GET', '/auth/v1/user', { admin: true, tests: [status(200), "pm.test('is the admin', () => pm.expect(pm.response.json().email).to.eql(pm.environment.get('admin_email').toLowerCase()));"] }),
      req('Am I an admin? (rpc is_admin)', 'POST', '/rest/v1/rpc/is_admin', { admin: true, body: {}, tests: [status(200), "pm.test('true', () => pm.expect(pm.response.json()).to.eql(true));"] }),
      req('Wrong password is refused', 'POST', '/auth/v1/token?grant_type=password', { body: { email: '{{admin_email}}', password: 'definitely-wrong' }, tests: [status(400)] }),
    ]),

    folder('2. Public (what visitors can do)', [
      req('All published projects (rpc portfolio_projects)', 'POST', '/rest/v1/rpc/portfolio_projects', {
        body: {},
        tests: [status(200), "const p = pm.response.json(); pm.test('only published', () => p.forEach((x) => pm.expect(x.is_published).to.eql(true))); pm.test('details attached', () => pm.expect(p[0]).to.include.keys('category', 'tools', 'images', 'objectives', 'contributions', 'outcomes'));"],
      }),
      req('One project (rpc get_project)', 'POST', '/rest/v1/rpc/get_project', { body: { p_slug: 'project-1' }, tests: [status(200), "pm.test('Project 1', () => pm.expect(pm.response.json().slug).to.eql('project-1'));"] }),
      req('Projects by category (rpc projects_by_category)', 'POST', '/rest/v1/rpc/projects_by_category', { body: { p_category: 'ux-ui' }, tests: [status(200), "pm.test('all in that category', () => pm.response.json().forEach((x) => pm.expect(x.category.slug).to.eql('ux-ui')));"] }),
      req('Find a category id (REST)', 'GET', '/rest/v1/categories?slug=eq.ux-ui&select=id,name', { tests: [status(200), "pm.environment.set('ux_category_id', pm.response.json()[0].id);"] }),
      req('Projects by category via REST filter', 'GET', '/rest/v1/projects?category_id=eq.{{ux_category_id}}&select=id,title,slug,project_type,category_id&order=sort_order.asc', { tests: [status(200), "pm.test('all in that category', () => pm.response.json().forEach((x) => pm.expect(x.category_id).to.eql(pm.environment.get('ux_category_id'))));"] }),
      req('Project gallery (rpc project_gallery)', 'POST', '/rest/v1/rpc/project_gallery', { body: { p_slug: 'project-1' }, tests: [status(200), "pm.test('has images', () => pm.expect(pm.response.json().length).to.be.above(0));"] }),
      req('Find a project id (REST)', 'GET', '/rest/v1/projects?slug=eq.project-1&select=id', { tests: [status(200), "pm.environment.set('sample_project_id', pm.response.json()[0].id);"] }),
      req('Project gallery via REST', 'GET', '/rest/v1/project_images?project_id=eq.{{sample_project_id}}&select=*&order=sort_order.asc', { tests: [status(200), "pm.test('has images', () => pm.expect(pm.response.json().length).to.be.above(0));"] }),
      req('Projects via REST (published only)', 'GET', '/rest/v1/projects?select=id,title,slug,is_published,category:categories(name),project_images(*),project_tools(tool_id)&order=sort_order.asc', { tests: [status(200), "pm.test('no drafts', () => pm.response.json().forEach((x) => pm.expect(x.is_published).to.eql(true)));"] }),
      req('Categories with project counts', 'GET', '/rest/v1/categories?select=*,projects(count)&order=sort_order.asc', { tests: [status(200)] }),
      req('Tools', 'GET', '/rest/v1/tools?select=*&order=sort_order.asc', { tests: [status(200)] }),
      req('Skills', 'GET', '/rest/v1/skills?select=*&is_visible=eq.true&order=sort_order.asc', { tests: [status(200)] }),
      req('Services', 'GET', '/rest/v1/services?select=*&order=sort_order.asc', { tests: [status(200)] }),
      req('Testimonials (published)', 'GET', '/rest/v1/testimonials?select=*', { tests: [status(200)] }),
      req('Profile', 'GET', '/rest/v1/profile?select=*', { tests: [status(200), "pm.test('one row', () => pm.expect(pm.response.json().length).to.eql(1));"] }),
      req('Social links', 'GET', '/rest/v1/social_links?select=*&order=sort_order.asc', { tests: [status(200)] }),
      req('Public settings', 'GET', '/rest/v1/site_settings?select=key,value', { tests: [status(200)] }),
      req('Send a contact message (rpc submit_contact_message)', 'POST', '/rest/v1/rpc/submit_contact_message', {
        body: { p_name: 'Postman test', p_email: 'postman-{{run}}@example.com', p_subject: 'Hello', p_message: 'Sent by the Postman collection.', p_topics: ['A website'] },
        tests: [status(200), "pm.environment.set('message_id', pm.response.json()); pm.test('returns an id', () => pm.expect(pm.response.json()).to.match(/^[0-9a-f-]{36}$/));"],
      }),
    ]),

    folder('3. Security checks (must be refused)', [
      req('Visitor cannot read messages', 'GET', '/rest/v1/contact_messages?select=*', { tests: [status(401, 403)] }),
      req('Visitor cannot create a project', 'POST', '/rest/v1/projects', { body: { title: 'Hack', slug: 'hack-{{run}}' }, tests: [status(401, 403)] }),
      req('Visitor cannot edit the profile', 'PATCH', '/rest/v1/profile?id=eq.1', { body: { full_name: 'Hacked' }, tests: [status(401, 403)] }),
      req('Visitor cannot delete projects', 'DELETE', '/rest/v1/projects?slug=eq.project-1', { tests: [status(401, 403)] }),
      req('Visitor cannot call save_project', 'POST', '/rest/v1/rpc/save_project', { body: { payload: { title: 'x', slug: 'x' } }, tests: [status(401, 403)] }),
      req('Visitor cannot see the dashboard numbers', 'POST', '/rest/v1/rpc/admin_dashboard_stats', { body: {}, tests: [status(401, 403)] }),
      req('Visitor cannot open a draft', 'POST', '/rest/v1/rpc/get_project', { body: { p_slug: 'artlock' }, tests: [status(200), "pm.test('nothing returned', () => pm.expect(pm.response.json()).to.eql(null));"] }),
      req('Visitor cannot upload files', 'POST', '/storage/v1/object/portfolio/media/hack-{{run}}.png', { headers: [{ key: 'Content-Type', value: 'image/png' }], file: 'docs/postman/test-image.png', tests: [status(400, 401, 403)] }),
      req('Contact form rejects a bad email', 'POST', '/rest/v1/rpc/submit_contact_message', { body: { p_name: 'X', p_email: 'not-an-email', p_message: 'Hi' }, tests: [status(400)] }),
    ]),

    folder('4. Admin — projects', [
      req('Dashboard numbers (rpc admin_dashboard_stats)', 'POST', '/rest/v1/rpc/admin_dashboard_stats', { admin: true, body: {}, tests: [status(200), "pm.test('has counts', () => pm.expect(pm.response.json()).to.include.keys('projects', 'published', 'messages_new'));"] }),
      req('All projects incl. drafts', 'GET', '/rest/v1/projects?select=id,title,slug,is_published,is_featured,is_placeholder&order=sort_order.asc', { admin: true, tests: [status(200)] }),
      req('Create project (rpc save_project)', 'POST', '/rest/v1/rpc/save_project', {
        admin: true,
        body: {
          payload: {
            title: 'Postman project {{run}}',
            slug: 'postman-project-{{run}}',
            summary: 'Created by the Postman collection.',
            description: 'Overview text. Second sentence.',
            project_type: 'Website',
            target_audience: 'Postman testers.',
            is_published: false,
            theme: { bg: '#101114', fg: '#f2f2ee' },
            intro_style: 'blur',
            objectives: [{ body: 'First objective' }],
            contributions: [{ body: 'UX research' }],
            outcomes: [{ kind: 'deliverable', title: 'Prototype', body: null }],
            category_id: null,
            tool_ids: [],
          },
        },
        tests: [status(200), "pm.environment.set('project_id', pm.response.json()); pm.test('id', () => pm.expect(pm.response.json()).to.match(/^[0-9a-f-]{36}$/));"],
        description: 'Creates (or, with an `id`, updates) a project and replaces its lists in one transaction. Send the full project when updating.',
      }),
      req('Create a category for the project', 'POST', '/rest/v1/categories', { admin: true, headers: [ret], body: { name: 'Postman cat {{run}}', slug: 'postman-cat-{{run}}' }, tests: [status(201), "pm.environment.set('project_category_id', pm.response.json()[0].id);"] }),
      req('Pick a tool', 'GET', '/rest/v1/tools?select=id&limit=1', { admin: true, tests: [status(200), "pm.environment.set('some_tool_id', pm.response.json()[0].id);"] }),
      req('Set category + tools (rpc save_project)', 'POST', '/rest/v1/rpc/save_project', { admin: true, body: { payload: { id: '{{project_id}}', title: 'Postman project {{run}}', slug: 'postman-project-{{run}}', category_id: '{{project_category_id}}', tool_ids: ['{{some_tool_id}}'] } }, tests: [status(200)] }),
      req('Link another tool directly (junction table)', 'POST', '/rest/v1/project_tools', { admin: true, headers: [ret], pre: [], body: { project_id: '{{project_id}}', tool_id: '{{some_tool_id}}' }, tests: [status(409)], description: 'The (project_id, tool_id) pair is the primary key, so the same link twice is refused.' }),
      req('Foreign key must exist', 'PATCH', '/rest/v1/projects?id=eq.{{project_id}}', { admin: true, body: { category_id: '00000000-0000-4000-8000-0000000000ff' }, tests: [status(409, 400)] }),
      req('Read project with everything attached', 'GET', '/rest/v1/projects?id=eq.{{project_id}}&select=*,category:categories(id,name),project_tools(tool_id),project_objectives(*),project_contributions(*),project_outcomes(*),project_images(*)', {
        admin: true,
        tests: [status(200), "pm.test('one project with lists', () => { const p = pm.response.json()[0]; pm.expect(p.project_objectives.length).to.eql(1); pm.expect(p.project_outcomes.length).to.eql(1); });"],
      }),
      req('Update project (rpc save_project)', 'POST', '/rest/v1/rpc/save_project', {
        admin: true,
        body: { payload: { id: '{{project_id}}', title: 'Postman project {{run}} (edited)', slug: 'postman-project-{{run}}', summary: 'Edited.', is_published: true, objectives: [{ body: 'A' }, { body: 'B' }] } },
        tests: [status(200)],
      }),
      req('Publish / unpublish / feature (PATCH)', 'PATCH', '/rest/v1/projects?id=eq.{{project_id}}', { admin: true, headers: [ret], body: { is_published: false, is_featured: false }, tests: [status(200), "pm.test('unpublished', () => pm.expect(pm.response.json()[0].is_published).to.eql(false));"] }),
      req('Rejects an unsafe link', 'PATCH', '/rest/v1/projects?id=eq.{{project_id}}', { admin: true, body: { live_url: 'javascript:alert(1)' }, tests: [status(400)] }),
      req('Add a gallery image row (by link)', 'POST', '/rest/v1/project_images', {
        admin: true,
        headers: [ret],
        body: { project_id: '{{project_id}}', kind: 'wireframe', url: '/placeholders/project-1-wireframe.jpg', alt: 'Sample wireframe', caption: 'Wireframe' },
        tests: [status(201), "pm.environment.set('image_id', pm.response.json()[0].id);"],
      }),
      req('Reorder projects (rpc reorder_rows)', 'POST', '/rest/v1/rpc/reorder_rows', { admin: true, body: { p_table: 'project_images', p_ids: ['{{image_id}}'] }, tests: [status(200, 204)] }),
      req('Delete the image row', 'DELETE', '/rest/v1/project_images?id=eq.{{image_id}}', { admin: true, tests: [status(204)] }),
      req('Deleting the category keeps the project', 'DELETE', '/rest/v1/categories?id=eq.{{project_category_id}}', { admin: true, tests: [status(204)] }),
      req('…project is now uncategorised', 'GET', '/rest/v1/projects?id=eq.{{project_id}}&select=id,category_id', { admin: true, tests: [status(200), "pm.test('still there, no category', () => { const p = pm.response.json(); pm.expect(p.length).to.eql(1); pm.expect(p[0].category_id).to.eql(null); });"] }),
      req('Delete the project', 'DELETE', '/rest/v1/projects?id=eq.{{project_id}}', { admin: true, headers: [ret], tests: [status(200), "pm.test('deleted one', () => pm.expect(pm.response.json().length).to.eql(1));"] }),
    ]),

    folder('5. Admin — categories, tools, skills, services, testimonials', [
      req('Create category', 'POST', '/rest/v1/categories', { admin: true, headers: [ret], body: { name: 'Postman {{run}}', slug: 'postman-{{run}}' }, tests: [status(201), "pm.environment.set('category_id', pm.response.json()[0].id);"] }),
      req('Duplicate slug is refused', 'POST', '/rest/v1/categories', { admin: true, body: { name: 'Postman again {{run}}', slug: 'postman-{{run}}' }, tests: [status(409)] }),
      req('Update category', 'PATCH', '/rest/v1/categories?id=eq.{{category_id}}', { admin: true, headers: [ret], body: { description: 'Edited by Postman' }, tests: [status(200)] }),
      req('Delete category', 'DELETE', '/rest/v1/categories?id=eq.{{category_id}}', { admin: true, tests: [status(204)] }),
      req('Create tool', 'POST', '/rest/v1/tools', { admin: true, headers: [ret], body: { name: 'Tool {{run}}', slug: 'tool-{{run}}', kind: 'software', icon: 'design', accent: '#9999ff', level: 3 }, tests: [status(201), "pm.environment.set('tool_id', pm.response.json()[0].id);"] }),
      req('Bad colour is refused', 'PATCH', '/rest/v1/tools?id=eq.{{tool_id}}', { admin: true, body: { accent: 'red' }, tests: [status(400)] }),
      req('Delete tool', 'DELETE', '/rest/v1/tools?id=eq.{{tool_id}}', { admin: true, tests: [status(204)] }),
      req('Create skill', 'POST', '/rest/v1/skills', { admin: true, headers: [ret], body: { name: 'Skill {{run}}', group_name: 'Design' }, tests: [status(201), "pm.environment.set('skill_id', pm.response.json()[0].id);"] }),
      req('Hide skill', 'PATCH', '/rest/v1/skills?id=eq.{{skill_id}}', { admin: true, body: { is_visible: false }, tests: [status(204)] }),
      req('Delete skill', 'DELETE', '/rest/v1/skills?id=eq.{{skill_id}}', { admin: true, tests: [status(204)] }),
      req('Create service', 'POST', '/rest/v1/services', { admin: true, headers: [ret], body: { title: 'Service {{run}}', description: 'Test' }, tests: [status(201), "pm.environment.set('service_id', pm.response.json()[0].id);"] }),
      req('Delete service', 'DELETE', '/rest/v1/services?id=eq.{{service_id}}', { admin: true, tests: [status(204)] }),
      req('Create testimonial (unpublished)', 'POST', '/rest/v1/testimonials', { admin: true, headers: [ret], body: { author_name: 'Postman', quote: 'Test quote — delete me.', is_published: false }, tests: [status(201), "pm.environment.set('testimonial_id', pm.response.json()[0].id);"] }),
      req('Delete testimonial', 'DELETE', '/rest/v1/testimonials?id=eq.{{testimonial_id}}', { admin: true, tests: [status(204)] }),
    ]),

    folder('6. Admin — profile, links, settings, messages', [
      req('Read profile', 'GET', '/rest/v1/profile?id=eq.1&select=*', { admin: true, tests: [status(200), "pm.environment.set('profile_location', pm.response.json()[0].location || '');"] }),
      req('Update profile', 'PATCH', '/rest/v1/profile?id=eq.1', { admin: true, headers: [ret], body: { availability: 'Updated by Postman {{run}}' }, tests: [status(200)] }),
      req('Profile cannot be deleted', 'DELETE', '/rest/v1/profile?id=eq.1', { admin: true, headers: [ret], tests: [status(200), "pm.test('nothing deleted', () => pm.expect(pm.response.json().length).to.eql(0));"] }),
      req('Create social link', 'POST', '/rest/v1/social_links', { admin: true, headers: [ret], body: { label: 'Test {{run}}', url: 'https://example.com/', is_visible: false }, tests: [status(201), "pm.environment.set('social_id', pm.response.json()[0].id);"] }),
      req('Delete social link', 'DELETE', '/rest/v1/social_links?id=eq.{{social_id}}', { admin: true, tests: [status(204)] }),
      req('Save a setting (upsert)', 'POST', '/rest/v1/site_settings?on_conflict=key', { admin: true, headers: [{ key: 'Prefer', value: 'resolution=merge-duplicates' }], body: { key: 'mark_placeholders', value: true, is_public: true }, tests: [status(201, 200, 204)] }),
      req('List messages', 'GET', '/rest/v1/contact_messages?select=*&order=created_at.desc', { admin: true, tests: [status(200), "pm.test('has the Postman message', () => pm.expect(pm.response.json().some((m) => m.id === pm.environment.get('message_id'))).to.eql(true));"] }),
      req('Count new messages', 'HEAD', '/rest/v1/contact_messages?select=id&status=eq.new', { admin: true, headers: [{ key: 'Prefer', value: 'count=exact' }], tests: [status(200, 206), "pm.test('content-range has a total', () => pm.expect(pm.response.headers.get('Content-Range')).to.match(/\\/\\d+$/));"] }),
      req('Mark message as read', 'PATCH', '/rest/v1/contact_messages?id=eq.{{message_id}}', { admin: true, headers: [ret], body: { status: 'read' }, tests: [status(200)] }),
      req('Delete message', 'DELETE', '/rest/v1/contact_messages?id=eq.{{message_id}}', { admin: true, tests: [status(204)] }),
    ]),

    folder('7. Admin — storage (media upload & delete)', [
      req('Upload an image to media/', 'POST', '/storage/v1/object/portfolio/media/postman-{{run}}.png', {
        admin: true,
        headers: [{ key: 'Content-Type', value: 'image/png' }],
        file: 'docs/postman/test-image.png',
        tests: [status(200), "pm.environment.set('file_path', 'media/postman-' + pm.collectionVariables.get('run') + '.png');"],
        description: 'Body → binary → choose docs/postman/test-image.png (or any image under 10 MB).',
      }),
      req('List files in media/', 'POST', '/storage/v1/object/list/portfolio', { admin: true, body: { prefix: 'media', limit: 100, offset: 0 }, tests: [status(200), "pm.test('uploaded file is listed', () => pm.expect(pm.response.json().some((f) => 'media/' + f.name === pm.environment.get('file_path'))).to.eql(true));"] }),
      req('Public link works', 'GET', '/storage/v1/object/public/portfolio/{{file_path}}', { tests: [status(200)] }),
      req('Upload outside the allowed folders is refused', 'POST', '/storage/v1/object/portfolio/secret/postman-{{run}}.png', { admin: true, headers: [{ key: 'Content-Type', value: 'image/png' }], file: 'docs/postman/test-image.png', tests: [status(400, 403)] }),
      req('Non-image file is refused', 'POST', '/storage/v1/object/portfolio/media/postman-{{run}}.txt', { admin: true, headers: [{ key: 'Content-Type', value: 'text/plain' }], body: 'hello', tests: [status(400, 415)] }),
      req('Delete the file', 'DELETE', '/storage/v1/object/portfolio', { admin: true, body: { prefixes: ['{{file_path}}'] }, tests: [status(200), "pm.test('one file removed', () => pm.expect(pm.response.json().length).to.eql(1));"] }),
    ]),

    folder('8. Sign out', [
      req('Sign out', 'POST', '/auth/v1/logout', { admin: true, body: {}, tests: [status(204)] }),
    ]),
  ],
};

const environment = {
  name: 'Janna Portfolio',
  values: [
    { key: 'base_url', value: 'https://vidsjdnwsuyyitmhsfcc.supabase.co', enabled: true },
    { key: 'anon_key', value: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZpZHNqZG53c3V5eWl0bWhzZmNjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzMzgzMDIsImV4cCI6MjEwOTkxNDMwMn0.6ZcFdtZLwE8xmImnF2OoYve6PkVBh4DfyY9rt2ZYf-Y', enabled: true },
    { key: 'admin_email', value: 'you@example.com', enabled: true },
    { key: 'admin_password', value: '', enabled: true, type: 'secret' },
    { key: 'access_token', value: '', enabled: true, type: 'secret' },
  ],
  _postman_variable_scope: 'environment',
};

writeFileSync(resolve(here, 'Janna Portfolio.postman_collection.json'), JSON.stringify(collection, null, 2) + '\n');
writeFileSync(resolve(here, 'Janna Portfolio.postman_environment.json'), JSON.stringify(environment, null, 2) + '\n');
console.log('wrote the Postman collection + environment');
