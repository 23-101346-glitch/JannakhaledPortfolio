import { createClient } from '@supabase/supabase-js';

// The ONLY keys the browser ever gets: the project URL and the public "anon" key.
// Both are safe to ship — every rule about who can read or change what lives in the
// database (Row Level Security). The service-role key must never appear in this app.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export const BUCKET = 'portfolio';

if (!isSupabaseConfigured && import.meta.env.DEV) {
  console.info('[portfolio] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not set — showing the bundled sample content (src/data/fallback.json). The admin dashboard needs Supabase.');
}

// turn a stored file path or a link into something an <img> can load
export function mediaUrl(path, url) {
  if (path && supabase) return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/')) return `${import.meta.env.BASE_URL}${url.slice(1)}`;
  return url;
}

// a readable message for anything Supabase throws back
export function errorMessage(err) {
  if (!err) return 'Something went wrong.';
  if (typeof err === 'string') return err;
  if (err.code === '23505') return 'That name or slug is already used — pick another one.';
  if (err.code === '23514') return 'Some of the values aren’t valid (check slugs, links, colours and lengths).';
  if (err.code === '42501') return 'You don’t have permission to do that.';
  if (err.message === 'Failed to fetch') return 'Couldn’t reach the server — check your connection.';
  return err.message || 'Something went wrong.';
}
