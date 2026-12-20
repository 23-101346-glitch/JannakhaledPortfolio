// Public reads + the contact form. Everything here works for a logged-out visitor.
// The filters (published / visible / public) repeat what the database rules already
// enforce, so a signed-in admin browsing the site still sees exactly what visitors see.
import { supabase, isSupabaseConfigured } from '../supabase.js';
import fallback from '../../data/fallback.json';

const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// if the database is paused, down or slow, the site shows the bundled copy instead of an error
const FALLBACK_AFTER_MS = 5000;

export async function fetchPortfolio() {
  if (!isSupabaseConfigured) return { ...fallback, source: 'fallback' };
  try {
    return await Promise.race([
      fetchFromSupabase(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase timed out')), FALLBACK_AFTER_MS)),
    ]);
  } catch (error) {
    console.warn('[portfolio] using the bundled content —', error?.message || error);
    return { ...fallback, source: 'fallback' };
  }
}

async function fetchFromSupabase() {

  // page copy, process steps and FAQs: optional, so the site still loads if a table is missing
  const optional = (query) => query.then(({ data, error }) => (error ? [] : data ?? []));

  const [projects, profile, socialLinks, categories, tools, skills, services, testimonials, settings, pages, processSteps, faqs] = await Promise.all([
    supabase.rpc('portfolio_projects').then(check),
    supabase.from('profile').select('*').eq('id', 1).maybeSingle().then(check),
    supabase.from('social_links').select('*').eq('is_visible', true).order('sort_order').then(check),
    supabase.from('categories').select('*').order('sort_order').then(check),
    supabase.from('tools').select('*').eq('show_in_toolbox', true).order('sort_order').then(check),
    supabase.from('skills').select('*').eq('is_visible', true).order('sort_order').then(check),
    supabase.from('services').select('*').eq('is_published', true).order('sort_order').then(check),
    supabase.from('testimonials').select('*').eq('is_published', true).order('sort_order').then(check),
    supabase.from('site_settings').select('key, value').eq('is_public', true).then(check),
    optional(supabase.from('pages').select('*').eq('is_published', true).order('sort_order')),
    optional(supabase.from('process_steps').select('*').eq('is_published', true).order('sort_order')),
    optional(supabase.from('faqs').select('*').eq('is_published', true).order('sort_order')),
  ]);

  return {
    projects: projects ?? [],
    profile,
    socialLinks,
    categories,
    tools,
    skills,
    services,
    testimonials,
    settings: Object.fromEntries((settings ?? []).map((s) => [s.key, s.value])),
    pages,
    processSteps,
    faqs,
    source: 'supabase',
  };
}

// published projects of one category (by the category's slug)
export async function fetchProjectsByCategory(categorySlug) {
  if (!isSupabaseConfigured) return fallback.projects.filter((p) => p.category?.slug === categorySlug);
  return check(await supabase.rpc('projects_by_category', { p_category: categorySlug }));
}

// the images of one project
export async function fetchProjectGallery(slug) {
  if (!isSupabaseConfigured) return fallback.projects.find((p) => p.slug === slug)?.images ?? [];
  return check(await supabase.rpc('project_gallery', { p_slug: slug }));
}

// one project by slug — published for everyone, drafts too when an admin is signed in (preview)
export async function fetchProject(slug) {
  if (!isSupabaseConfigured) return fallback.projects.find((p) => p.slug === slug) ?? null;
  return check(await supabase.rpc('get_project', { p_slug: slug }));
}

export async function submitContactMessage({ name, email, message, subject, topics }) {
  if (!isSupabaseConfigured) throw new Error('NOT_CONFIGURED');
  return check(
    await supabase.rpc('submit_contact_message', {
      p_name: name,
      p_email: email,
      p_message: message,
      p_subject: subject || null,
      p_topics: topics ?? [],
    })
  );
}
