// TEST ONLY — a tiny stand-in for the parts of Supabase this site uses (Auth password
// login, the PostgREST REST/RPC API, and Storage), running against the LOCAL test
// database from reset-local.sh. Docker and the real Supabase CLI can't run in every
// environment; this lets the dashboard, the public site and the Postman collection be
// exercised end-to-end with the REAL migrations and Row Level Security doing the work:
// every request runs as `anon` or `authenticated` with the JWT claims set, exactly like
// PostgREST. It is NOT a production server and implements only what this project needs.
//
//   node supabase/tests/mock-supabase.mjs        (listens on http://localhost:54321)
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import pg from 'pg';

const PORT = Number(process.env.MOCK_PORT || 54321);
const SECRET = 'local-test-jwt-secret-not-for-production';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/portfolio_test' });
const FILES = fs.mkdtempSync(path.join(os.tmpdir(), 'mock-storage-'));

// test accounts (created on start)
const USERS = [
  { id: '00000000-0000-4000-8000-000000000001', email: 'admin@example.com', password: 'admin-pass-123', admin: true },
  { id: '00000000-0000-4000-8000-000000000002', email: 'someone@example.com', password: 'user-pass-123', admin: false },
];

// ── JWT ─────────────────────────────────────────────────────────────────────
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
export function sign(payload) {
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64(payload);
  const sig = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
function verify(token) {
  const [h, b, s] = String(token || '').split('.');
  if (!s) return null;
  const want = crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url');
  if (want !== s) return null;
  const p = JSON.parse(Buffer.from(b, 'base64url').toString());
  if (p.exp && p.exp < Date.now() / 1000) return null;
  return p;
}
export const ANON_KEY = sign({ role: 'anon', iss: 'mock-supabase', iat: 1700000000, exp: 2000000000 });

// ── helpers ─────────────────────────────────────────────────────────────────
const IDENT = /^[a-z_][a-z0-9_]*$/;
const ident = (s) => {
  if (!IDENT.test(s)) throw httpError(400, 'PGRST100', `bad identifier ${s}`);
  return `"${s}"`;
};
function httpError(status, code, message) {
  const e = new Error(message);
  e.status = status;
  e.code = code;
  return e;
}
const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

function claimsFor(req) {
  const auth = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  const key = req.headers.apikey;
  const p = verify(auth) || verify(key);
  if (!p) throw httpError(401, 'PGRST301', 'JWT invalid or missing');
  return p;
}

// run `fn(client)` as the request's role, like PostgREST does
async function asRole(claims, fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(`set local role ${claims.role === 'authenticated' ? 'authenticated' : 'anon'}`);
    await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    const out = await fn(client);
    await client.query('commit');
    return out;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

function pgError(err, claims) {
  if (err.status) return { status: err.status, body: { code: err.code, message: err.message, details: null, hint: null } };
  const code = err.code || 'XX000';
  let status = 400;
  if (code === '42501') status = claims?.role === 'authenticated' ? 403 : 401;
  else if (code === '23505') status = 409;
  else if (code === 'P0002') status = 404;
  else if (code === '53400') status = 429;
  else if (code.startsWith('08') || code === 'XX000') status = 500;
  return { status, body: { code, message: err.message, details: err.detail ?? null, hint: err.hint ?? null } };
}

// ── PostgREST-style query building ──────────────────────────────────────────
function splitTop(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

let fkCache = null;
async function foreignKeys(client) {
  if (fkCache) return fkCache;
  const { rows } = await pool.query(`
    select tc.table_name as child, kcu.column_name as col, ccu.table_name as parent, ccu.column_name as pcol
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
    join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
    where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'`);
  fkCache = rows;
  return rows;
}

async function selectExpr(client, table, alias, select = '*') {
  const fks = await foreignKeys(client);
  const parts = splitTop(select || '*');
  const cols = [];
  const embeds = [];
  for (const raw of parts) {
    const m = raw.match(/^(?:([a-z_]+):)?([a-z_]+)\((.*)\)$/s);
    if (m) {
      const [, as, rel, inner] = m;
      const toMany = fks.find((f) => f.child === rel && f.parent === table);
      const toOne = fks.find((f) => f.child === table && f.parent === rel);
      const sub = `e_${rel}`;
      if (toMany && inner.trim() === 'count') {
        embeds.push(`'${as || rel}', jsonb_build_array(jsonb_build_object('count', (select count(*) from public.${ident(rel)} ${sub} where ${sub}.${ident(toMany.col)} = ${alias}.${ident(toMany.pcol)})))`);
        continue;
      }
      const innerExpr = await selectExpr(client, rel, sub, inner);
      if (toMany) embeds.push(`'${as || rel}', coalesce((select jsonb_agg(${innerExpr}) from public.${ident(rel)} ${sub} where ${sub}.${ident(toMany.col)} = ${alias}.${ident(toMany.pcol)}), '[]'::jsonb)`);
      else if (toOne) embeds.push(`'${as || rel}', (select ${innerExpr} from public.${ident(rel)} ${sub} where ${sub}.${ident(toOne.pcol)} = ${alias}.${ident(toOne.col)})`);
      else throw httpError(400, 'PGRST200', `no relationship between ${table} and ${rel}`);
    } else if (raw === '*') cols.push('*');
    else cols.push(raw);
  }
  let base;
  if (cols.includes('*') || cols.length === 0) base = `to_jsonb(${alias})`;
  else base = `jsonb_build_object(${cols.map((c) => `'${c}', ${alias}.${ident(c)}`).join(', ')})`;
  return embeds.length ? `(${base} || jsonb_build_object(${embeds.join(', ')}))` : base;
}

const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'like', ilike: 'ilike' };
const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);

function whereClause(params, alias, values) {
  const conds = [];
  for (const [key, raw] of params) {
    if (RESERVED.has(key)) continue;
    const col = `${alias}.${ident(key)}`;
    const dot = raw.indexOf('.');
    const op = raw.slice(0, dot);
    const val = raw.slice(dot + 1);
    if (op === 'is') {
      if (!['null', 'true', 'false'].includes(val)) throw httpError(400, 'PGRST100', 'bad is filter');
      conds.push(`${col} is ${val}`);
    } else if (op === 'in') {
      const items = val.replace(/^\(|\)$/g, '').split(',').filter(Boolean);
      values.push(items);
      conds.push(`${col}::text = any($${values.length}::text[])`);
    } else if (OPS[op]) {
      values.push(op === 'like' || op === 'ilike' ? val.replace(/\*/g, '%') : val);
      conds.push(`${col}::text ${OPS[op]} $${values.length}`);
    } else throw httpError(400, 'PGRST100', `unsupported filter ${op}`);
  }
  return conds.length ? `where ${conds.join(' and ')}` : '';
}

function orderClause(order, alias) {
  if (!order) return '';
  return `order by ${order
    .split(',')
    .map((o) => {
      const [c, dir, nulls] = o.split('.');
      return `${alias}.${ident(c)} ${dir === 'desc' ? 'desc' : 'asc'}${nulls === 'nullsfirst' ? ' nulls first' : nulls === 'nullslast' ? ' nulls last' : ''}`;
    })
    .join(', ')}`;
}

const toParam = (v) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v);

// json/jsonb columns get JSON text (a plain string is a valid JSON value there)
const typeCache = {};
async function jsonColumns(table) {
  if (!typeCache[table]) {
    const { rows } = await pool.query("select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 and data_type in ('json', 'jsonb')", [table]);
    typeCache[table] = new Set(rows.map((r) => r.column_name));
  }
  return typeCache[table];
}
const colParam = (jsonCols, col, v) => (jsonCols.has(col) && v !== null && v !== undefined ? JSON.stringify(v) : toParam(v));

async function rest(req, res, url, claims) {
  const table = url.pathname.replace('/rest/v1/', '');
  const params = [...url.searchParams.entries()];
  const q = Object.fromEntries(params);
  const prefer = req.headers.prefer || '';
  const wantsObject = (req.headers.accept || '').includes('vnd.pgrst.object');

  // RPC
  if (table.startsWith('rpc/')) {
    const fn = table.slice(4);
    const body = req.method === 'GET' ? q : JSON.parse((await readBody(req)).toString() || '{}');
    const args = Object.entries(body);
    const sql = `select public.${ident(fn)}(${args.map(([k], i) => `${ident(k)} => $${i + 1}`).join(', ')}) as r`;
    const result = await asRole(claims, (c) => c.query(sql, args.map(([, v]) => toParam(v))));
    return send(res, 200, result.rows[0]?.r ?? null);
  }

  ident(table);
  const values = [];
  const t = 't';

  if (req.method === 'GET' || req.method === 'HEAD') {
    const expr = await selectExpr(null, table, t, q.select);
    const where = whereClause(params, t, values);
    const sql = `select ${expr} as r from public.${ident(table)} ${t} ${where} ${orderClause(q.order, t)} ${q.limit ? `limit ${Number(q.limit)}` : ''} ${q.offset ? `offset ${Number(q.offset)}` : ''}`;
    const { rows, total } = await asRole(claims, async (c) => {
      const r = await c.query(sql, values);
      let n = r.rows.length;
      if (prefer.includes('count=exact')) n = (await c.query(`select count(*)::int as n from public.${ident(table)} ${t} ${where}`, values)).rows[0].n;
      return { rows: r.rows.map((x) => x.r), total: n };
    });
    const headers = { 'Content-Range': `${rows.length ? `0-${rows.length - 1}` : '*'}/${prefer.includes('count=exact') ? total : '*'}` };
    if (req.method === 'HEAD') return send(res, 200, undefined, headers);
    return single(res, rows, wantsObject, headers);
  }

  const body = ['POST', 'PATCH'].includes(req.method) ? JSON.parse((await readBody(req)).toString() || 'null') : null;
  const returning = prefer.includes('return=representation') ? `returning to_jsonb(${t}.*) as r` : '';

  const jsonCols = await jsonColumns(table);

  if (req.method === 'POST') {
    const rowsIn = Array.isArray(body) ? body : [body];
    const cols = Object.keys(rowsIn[0] || {});
    cols.forEach(ident);
    const tuples = rowsIn.map((row) => `(${cols.map((c) => {
      values.push(colParam(jsonCols, c, row[c]));
      return `$${values.length}`;
    }).join(', ')})`);
    let sql = `insert into public.${ident(table)} as ${t} (${cols.map(ident).join(', ')}) values ${tuples.join(', ')}`;
    if (prefer.includes('resolution=merge-duplicates')) {
      const target = q.on_conflict || (table === 'site_settings' ? 'key' : 'id');
      sql += ` on conflict (${target.split(',').map(ident).join(', ')}) do update set ${cols.map((c) => `${ident(c)} = excluded.${ident(c)}`).join(', ')}`;
    }
    const out = await asRole(claims, (c) => c.query(`${sql} ${returning}`, values));
    return returning ? single(res, out.rows.map((x) => x.r), wantsObject, {}, 201) : send(res, 201);
  }

  if (req.method === 'PATCH') {
    const cols = Object.keys(body || {});
    const sets = cols.map((c) => {
      values.push(colParam(jsonCols, c, body[c]));
      return `${ident(c)} = $${values.length}`;
    });
    const sql = `update public.${ident(table)} as ${t} set ${sets.join(', ')} ${whereClause(params, t, values)} ${returning}`;
    const out = await asRole(claims, (c) => c.query(sql, values));
    return returning ? single(res, out.rows.map((x) => x.r), wantsObject) : send(res, 204);
  }

  if (req.method === 'DELETE') {
    const sql = `delete from public.${ident(table)} as ${t} ${whereClause(params, t, values)} ${returning}`;
    const out = await asRole(claims, (c) => c.query(sql, values));
    return returning ? single(res, out.rows.map((x) => x.r), wantsObject) : send(res, 204);
  }
  throw httpError(405, 'PGRST000', 'method not allowed');
}

function single(res, rows, wantsObject, headers = {}, status = 200) {
  if (!wantsObject) return send(res, status, rows, headers);
  if (rows.length !== 1)
    return send(res, 406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `The result contains ${rows.length} rows`, hint: null });
  return send(res, status, rows[0], headers);
}

// ── Auth ────────────────────────────────────────────────────────────────────
function session(user) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access = sign({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', exp });
  return {
    access_token: access,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    refresh_token: `refresh-${user.id}`,
    user: publicUser(user),
  };
}
const publicUser = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });

async function auth(req, res, url) {
  const route = url.pathname.replace('/auth/v1/', '');
  if (route === 'token') {
    const body = JSON.parse((await readBody(req)).toString() || '{}');
    if (url.searchParams.get('grant_type') === 'password') {
      const user = USERS.find((u) => u.email === String(body.email).toLowerCase() && u.password === body.password);
      if (!user) return send(res, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      return send(res, 200, session(user));
    }
    if (url.searchParams.get('grant_type') === 'refresh_token') {
      const user = USERS.find((u) => `refresh-${u.id}` === body.refresh_token);
      if (!user) return send(res, 400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
      return send(res, 200, session(user));
    }
  }
  if (route === 'user') {
    const p = verify(req.headers.authorization?.replace(/^Bearer\s+/i, ''));
    const user = p && USERS.find((u) => u.id === p.sub);
    if (!user) return send(res, 401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' });
    if (req.method === 'PUT') {
      const body = JSON.parse((await readBody(req)).toString() || '{}');
      if (body.password) {
        if (String(body.password).length < 6) return send(res, 422, { code: 422, error_code: 'weak_password', msg: 'Password should be at least 6 characters.' });
        user.password = body.password;
      }
    }
    return send(res, 200, publicUser(user));
  }
  if (route === 'logout') return send(res, 204);
  if (route === 'signup') return send(res, 422, { code: 422, error_code: 'signup_disabled', msg: 'Signups not allowed for this instance' });
  return send(res, 404, { msg: 'not found' });
}

// ── Storage ─────────────────────────────────────────────────────────────────
async function storage(req, res, url, claims) {
  const route = decodeURIComponent(url.pathname.replace('/storage/v1/', ''));

  // public file
  let m = route.match(/^object\/public\/([^/]+)\/(.+)$/);
  if (m && req.method === 'GET') {
    const [, bucket, name] = m;
    const { rows } = await pool.query('select o.metadata, b.public from storage.objects o join storage.buckets b on b.id = o.bucket_id where o.bucket_id = $1 and o.name = $2', [bucket, name]);
    if (!rows[0]?.public) return send(res, 404, { statusCode: '404', error: 'not_found', message: 'Object not found' });
    const file = path.join(FILES, bucket, name);
    res.writeHead(200, { 'Content-Type': rows[0].metadata?.mimetype || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' });
    return fs.createReadStream(file).pipe(res);
  }

  // list
  m = route.match(/^object\/list\/([^/]+)$/);
  if (m && req.method === 'POST') {
    const body = JSON.parse((await readBody(req)).toString() || '{}');
    const prefix = String(body.prefix || '').replace(/\/+$/, '');
    const rows = await asRole(claims, (c) => c.query('select id, name, metadata, created_at from storage.objects where bucket_id = $1 and name like $2 order by created_at desc', [m[1], prefix ? `${prefix}/%` : '%'])).then((r) => r.rows);
    const files = [];
    const folders = new Set();
    rows.forEach((r) => {
      const rest = prefix ? r.name.slice(prefix.length + 1) : r.name;
      if (rest.includes('/')) folders.add(rest.split('/')[0]);
      else files.push({ id: r.id, name: rest, metadata: r.metadata, created_at: r.created_at, updated_at: r.created_at });
    });
    return send(res, 200, [...[...folders].map((name) => ({ id: null, name, metadata: null })), ...files].slice(0, body.limit || 100));
  }

  // upload
  m = route.match(/^object\/([^/]+)\/(.+)$/);
  if (m && req.method === 'POST') {
    const [, bucket, name] = m;
    const raw = await readBody(req);
    let data = raw;
    let mime = req.headers['content-type'] || 'application/octet-stream';
    if (mime.startsWith('multipart/form-data')) {
      const form = await new Request('http://x', { method: 'POST', headers: { 'content-type': mime }, body: raw }).formData();
      const file = [...form.values()].find((v) => typeof v !== 'string');
      data = Buffer.from(await file.arrayBuffer());
      mime = file.type || 'application/octet-stream';
    }
    const { rows: [b] } = await pool.query('select * from storage.buckets where id = $1', [bucket]);
    if (!b) return send(res, 400, { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' });
    if (b.file_size_limit && data.length > b.file_size_limit) return send(res, 413, { statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' });
    if (b.allowed_mime_types?.length && !b.allowed_mime_types.includes(mime)) return send(res, 415, { statusCode: '415', error: 'invalid_mime_type', message: `mime type ${mime} is not supported` });
    try {
      await asRole(claims, (c) => c.query('insert into storage.objects (bucket_id, name, owner, metadata) values ($1, $2, $3, $4)', [bucket, name, claims.sub || null, JSON.stringify({ size: data.length, mimetype: mime })]));
    } catch (err) {
      if (err.code === '42501') return send(res, 403, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
      if (err.code === '23505') return send(res, 409, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
      throw err;
    }
    const file = path.join(FILES, bucket, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
    return send(res, 200, { Key: `${bucket}/${name}`, Id: crypto.randomUUID() });
  }

  // delete many
  m = route.match(/^object\/([^/]+)$/);
  if (m && req.method === 'DELETE') {
    const body = JSON.parse((await readBody(req)).toString() || '{}');
    const names = body.prefixes || [];
    const { rows } = await asRole(claims, (c) => c.query('delete from storage.objects where bucket_id = $1 and name = any($2::text[]) returning name, id', [m[1], names]));
    rows.forEach((r) => fs.rmSync(path.join(FILES, m[1], r.name), { force: true }));
    return send(res, 200, rows.map((r) => ({ name: r.name, id: r.id, bucket_id: m[1] })));
  }
  return send(res, 404, { statusCode: '404', error: 'not_found', message: 'route not found' });
}

// ── server ──────────────────────────────────────────────────────────────────
function send(res, status, body, headers = {}) {
  if (res.headersSent) return;
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range', ...headers };
  if (body === undefined) {
    res.writeHead(status, h);
    return res.end();
  }
  res.writeHead(status, { 'Content-Type': 'application/json', ...h });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS',
      'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || '*',
      'Access-Control-Max-Age': '600',
    });
    return res.end();
  }
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let claims;
  try {
    if (url.pathname.startsWith('/auth/v1/')) return await auth(req, res, url);
    if (url.pathname.startsWith('/storage/v1/object/public/')) return await storage(req, res, url, null);
    claims = claimsFor(req);
    if (url.pathname.startsWith('/rest/v1/')) return await rest(req, res, url, claims);
    if (url.pathname.startsWith('/storage/v1/')) return await storage(req, res, url, claims);
    return send(res, 404, { message: 'not found' });
  } catch (err) {
    const { status, body } = pgError(err, claims);
    if (status >= 500) console.error(err);
    return send(res, status, body);
  }
});

async function setup() {
  await pool.query('alter table storage.objects add column if not exists metadata jsonb');
  for (const u of USERS) {
    await pool.query('insert into auth.users (id, email) values ($1, $2) on conflict do nothing', [u.id, u.email]);
    if (u.admin) await pool.query('insert into public.admins (user_id, email) values ($1, $2) on conflict do nothing', [u.id, u.email]);
  }
}

await setup();
server.listen(PORT, () => {
  console.log(`mock supabase on http://localhost:${PORT}`);
  console.log(`anon key: ${ANON_KEY}`);
});
