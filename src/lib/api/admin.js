// Admin API — every call here runs as the signed-in user. The database decides
// whether that user may do it (RLS + is_admin()), so hiding the dashboard is never
// the only protection.
import { supabase, BUCKET } from '../supabase.js';

const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
};

// ── auth ─────────────────────────────────────────────────────────────────────

export const signIn = (email, password) => db().auth.signInWithPassword({ email, password }).then(check);
export const signOut = () => db().auth.signOut();
export const checkIsAdmin = async () => Boolean(check(await db().rpc('is_admin')));

// ── generic table helpers ────────────────────────────────────────────────────

// only these tables can be edited through the generic helpers
const EDITABLE = new Set(['categories', 'tools', 'skills', 'services', 'testimonials', 'social_links', 'project_images', 'contact_messages', 'site_settings', 'profile']);
const guard = (table) => {
  if (!EDITABLE.has(table)) throw new Error(`Table "${table}" is not editable here.`);
};

export async function listRows(table, { order = 'sort_order', ascending = true, select = '*' } = {}) {
  guard(table);
  return check(await db().from(table).select(select).order(order, { ascending }));
}

export async function insertRow(table, row) {
  guard(table);
  return check(await db().from(table).insert(clean(row)).select().single());
}

export async function updateRow(table, id, patch, key = 'id') {
  guard(table);
  return check(await db().from(table).update(clean(patch)).eq(key, id).select().single());
}

export async function deleteRow(table, id) {
  guard(table);
  check(await db().from(table).delete().eq('id', id));
}

export async function reorderRows(table, ids) {
  check(await db().rpc('reorder_rows', { p_table: table, p_ids: ids }));
}

// trims text and turns empty strings into null; drops server-managed columns
function clean(row) {
  const out = {};
  Object.entries(row).forEach(([k, v]) => {
    if (['created_at', 'updated_at', 'published_at'].includes(k)) return;
    out[k] = typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;
  });
  return out;
}

// ── dashboard ────────────────────────────────────────────────────────────────

export const fetchStats = async () => check(await db().rpc('admin_dashboard_stats'));

// ── projects ─────────────────────────────────────────────────────────────────

export async function listProjects() {
  return check(
    await db()
      .from('projects')
      .select('id, title, slug, summary, category_id, is_published, is_featured, is_placeholder, sort_order, thumbnail_path, thumbnail_url, created_at, updated_at, category:categories(id, name), project_images(count), project_tools(count)')
      .order('sort_order')
  );
}

export async function getProject(id) {
  const row = check(
    await db()
      .from('projects')
      .select(
        '*, project_tools(tool_id), project_objectives(id, body, sort_order), project_contributions(id, body, sort_order), project_outcomes(id, kind, title, body, sort_order), project_images(*)'
      )
      .eq('id', id)
      .maybeSingle()
  );
  if (!row) return null;
  const bySort = (a, b) => a.sort_order - b.sort_order;
  return {
    ...row,
    tool_ids: row.project_tools.map((r) => r.tool_id),
    objectives: row.project_objectives.sort(bySort).map(({ body }) => ({ body })),
    contributions: row.project_contributions.sort(bySort).map(({ body }) => ({ body })),
    outcomes: row.project_outcomes.sort(bySort).map(({ kind, title, body }) => ({ kind, title, body: body || '' })),
    images: row.project_images.sort(bySort),
  };
}

// create or update a project and all its lists in one transaction (see save_project in SQL)
export async function saveProject(project) {
  const payload = clean({
    id: project.id || null,
    title: project.title,
    slug: project.slug,
    summary: project.summary,
    headline: project.headline,
    description: project.description,
    problem: project.problem,
    process: project.process,
    role: project.role,
    client: project.client,
    project_type: project.project_type,
    target_audience: project.target_audience,
    category_id: project.category_id || null,
    start_date: project.start_date,
    end_date: project.end_date,
    is_published: Boolean(project.is_published),
    is_featured: Boolean(project.is_featured),
    is_placeholder: Boolean(project.is_placeholder),
    sort_order: project.sort_order ?? null,
    thumbnail_path: project.thumbnail_path,
    thumbnail_url: project.thumbnail_url,
    thumbnail_alt: project.thumbnail_alt,
    theme: project.theme || {},
    intro_style: project.intro_style || 'default',
    live_url: project.live_url,
    prototype_url: project.prototype_url,
    repo_url: project.repo_url,
  });
  payload.category_id = project.category_id || null;
  payload.tool_ids = project.tool_ids || [];
  payload.objectives = (project.objectives || []).filter((o) => o.body?.trim());
  payload.contributions = (project.contributions || []).filter((o) => o.body?.trim());
  payload.outcomes = (project.outcomes || []).filter((o) => o.title?.trim());
  return check(await db().rpc('save_project', { payload }));
}

// quick toggles from the list (published / featured / sample)
export async function setProjectFlags(id, flags) {
  const allowed = {};
  ['is_published', 'is_featured', 'is_placeholder'].forEach((k) => {
    if (k in flags) allowed[k] = Boolean(flags[k]);
  });
  check(await db().from('projects').update(allowed).eq('id', id));
}

// removes the project's files from storage, then the project (its lists cascade)
export async function deleteProject(id) {
  await removeFolder(`projects/${id}`);
  check(await db().from('projects').delete().eq('id', id));
}

// ── project images ───────────────────────────────────────────────────────────

export async function addProjectImage(projectId, file, { kind = 'gallery', caption = '', alt = '' } = {}) {
  const path = await uploadFile(`projects/${projectId}/gallery`, file);
  try {
    const sort = check(await db().from('project_images').select('sort_order').eq('project_id', projectId).order('sort_order', { ascending: false }).limit(1));
    return check(
      await db()
        .from('project_images')
        .insert(clean({ project_id: projectId, kind, caption, alt: alt || caption, storage_path: path, sort_order: (sort[0]?.sort_order ?? -1) + 1 }))
        .select()
        .single()
    );
  } catch (err) {
    await removeFile(path).catch(() => {});
    throw err;
  }
}

export async function deleteProjectImage(image) {
  if (image.storage_path) await removeFile(image.storage_path);
  check(await db().from('project_images').delete().eq('id', image.id));
}

export async function setProjectThumbnail(project, file) {
  const path = await uploadFile(`projects/${project.id}/thumbnail`, file);
  try {
    check(await db().from('projects').update({ thumbnail_path: path }).eq('id', project.id));
  } catch (err) {
    await removeFile(path).catch(() => {});
    throw err;
  }
  if (project.thumbnail_path && project.thumbnail_path !== path) await removeFile(project.thumbnail_path).catch(() => {});
  return path;
}

export async function clearProjectThumbnail(project) {
  check(await db().from('projects').update({ thumbnail_path: null, thumbnail_url: null }).eq('id', project.id));
  if (project.thumbnail_path) await removeFile(project.thumbnail_path).catch(() => {});
}

// ── contact messages ─────────────────────────────────────────────────────────

export async function listMessages() {
  return check(await db().from('contact_messages').select('*, handler:admins(email, display_name)').order('created_at', { ascending: false }));
}

export async function setMessageStatus(id, status) {
  check(await db().from('contact_messages').update({ status }).eq('id', id));
}

export async function countNewMessages() {
  const { count, error } = await db().from('contact_messages').select('id', { count: 'exact', head: true }).eq('status', 'new');
  if (error) throw error;
  return count ?? 0;
}

// live: calls `onInsert(row)` for every new message (admins only — Realtime follows RLS)
export function watchMessages(onInsert) {
  const channel = db()
    // each listener gets its own channel (the layout and the Messages page both listen)
    .channel(`admin-contact-messages-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'contact_messages' }, (e) => onInsert(e.new))
    .subscribe();
  return () => db().removeChannel(channel);
}

// ── settings ─────────────────────────────────────────────────────────────────

export async function listSettings() {
  return check(await db().from('site_settings').select('*').order('key'));
}

export async function saveSetting(key, value, isPublic = true) {
  check(await db().from('site_settings').upsert({ key, value, is_public: isPublic }));
}

// ── storage ──────────────────────────────────────────────────────────────────

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml'];
const ALLOWED_TYPES = [...IMAGE_TYPES, 'application/pdf'];
export const FOLDERS = ['projects', 'profile', 'tools', 'testimonials', 'media'];

// "My Photo (1).JPG" → "1731256000000-a1b2-my-photo-1.jpg"
export function safeFileName(name) {
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'file';
  const ext = (dot > 0 ? name.slice(dot + 1) : '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${Date.now()}-${rand}-${base}${ext ? `.${ext}` : ''}`;
}

export function validateFile(file, { imagesOnly = true } = {}) {
  if (!file) return 'Choose a file first.';
  const types = imagesOnly ? IMAGE_TYPES : ALLOWED_TYPES;
  if (!types.includes(file.type)) return `“${file.name}” isn’t a supported ${imagesOnly ? 'image' : 'file'} type (${imagesOnly ? 'JPG, PNG, WebP, GIF, AVIF or SVG' : 'image or PDF'}).`;
  if (file.size > MAX_UPLOAD_BYTES) return `“${file.name}” is larger than 10 MB.`;
  return null;
}

export async function uploadFile(folder, file, { imagesOnly = true } = {}) {
  const problem = validateFile(file, { imagesOnly });
  if (problem) throw new Error(problem);
  const top = folder.split('/')[0];
  if (!FOLDERS.includes(top) || folder.includes('..')) throw new Error('Unknown upload folder.');
  const path = `${folder.replace(/\/+$/, '')}/${safeFileName(file.name)}`;
  check(await db().storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false }));
  return path;
}

export async function removeFile(path) {
  if (!path) return;
  check(await db().storage.from(BUCKET).remove([path]));
}

// list files (not folders) directly inside `prefix`
export async function listFiles(prefix) {
  const items = check(await db().storage.from(BUCKET).list(prefix, { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } }));
  return items.filter((i) => i.id).map((i) => ({ ...i, path: `${prefix}/${i.name}` }));
}

// remove everything under a folder, sub-folders included
export async function removeFolder(prefix) {
  const items = check(await db().storage.from(BUCKET).list(prefix, { limit: 1000 }));
  const files = items.filter((i) => i.id).map((i) => `${prefix}/${i.name}`);
  const folders = items.filter((i) => !i.id).map((i) => `${prefix}/${i.name}`);
  for (const f of folders) await removeFolder(f);
  if (files.length) check(await db().storage.from(BUCKET).remove(files));
}

// ── your own account ─────────────────────────────────────────────────────────

export async function changePassword(password) {
  const { error } = await db().auth.updateUser({ password });
  if (error) throw error;
}
