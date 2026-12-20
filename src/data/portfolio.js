// Turns database rows into the shapes the existing components already use,
// so the design didn't have to change to become data-driven.
import { mediaUrl } from '../lib/supabase.js';
import { art } from './artworks.js';
import site from './site.js';
import { aboutIntro, skills as staticSkills } from './about.js';

const DEFAULT_THEME = { bg: '#f5efe2', fg: '#0b0b0b', muted: '#6b6960', accent: '#a3121c', accent2: '#0b0b0b' };
const GLYPHS = ['keyhole', 'door', 'arrows', 'squiggle'];
const COVERS = [art.monolith, art.bloom, art.orbit, art.stack, art.arches, art.capsules];
const IMAGE_KINDS = { wireframe: 'Wireframe', final_ui: 'Final UI', process: 'Process', gallery: '' };

const paragraphs = (text) =>
  String(text || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

// "First sentence. The rest…" → a chapter title + body
function titled(text, fallbackTitle) {
  const paras = paragraphs(text);
  if (!paras.length) return null;
  const [first, ...rest] = paras;
  const m = first.match(/^(.{8,110}?[.!?])\s+(.+)$/s);
  if (m) return { title: m[1], body: [m[2], ...rest] };
  if (first.length <= 110 && rest.length) return { title: first, body: rest };
  return { title: fallbackTitle, body: paras };
}

const letterFor = (title) => {
  const m = title.match(/^(\S)\S*\s+(\d+)$/);
  if (m) return `${m[1]}${m[2]}`;
  return title.trim().charAt(0).toUpperCase() || '·';
};

export function toProject(row, index = 0, { markSamples = true } = {}) {
  const theme = { ...DEFAULT_THEME, ...(row.theme || {}) };
  const image = mediaUrl(row.thumbnail_path, row.thumbnail_url);
  const date = row.end_date || row.start_date;
  const tags = row.category ? [row.category.name] : [];
  const deliverables = (row.outcomes || []).filter((o) => o.kind === 'deliverable');
  const outcomes = (row.outcomes || []).filter((o) => o.kind !== 'deliverable');
  const objectives = (row.objectives || []).map((o) => o.body);
  const contributions = (row.contributions || []).map((o) => o.body);
  const gallery = (row.images || [])
    .map((img) => ({
      id: img.id,
      src: mediaUrl(img.storage_path, img.url),
      kind: img.kind,
      alt: img.alt || img.caption || `${row.title} image`,
      caption: [IMAGE_KINDS[img.kind], img.caption].filter(Boolean).join(' — ') || row.title,
    }))
    .filter((g) => g.src);

  const chapters = [];
  const overview = titled(row.description, 'Overview.');
  if (overview) chapters.push({ id: 'overview', label: 'Overview', ...overview });
  const problem = titled(row.problem, 'The question.');
  if (problem) chapters.push({ id: 'problem', label: 'The question', ...problem });
  const audience = paragraphs(row.target_audience);
  if (audience.length) chapters.push({ id: 'audience', label: 'Target audience', title: 'Who it’s for.', body: audience });
  if (objectives.length) chapters.push({ id: 'objectives', label: 'Objectives', title: 'What it set out to do.', list: objectives });
  const process = titled(row.process, 'How it came together.');
  if (process) chapters.push({ id: 'process', label: 'Process', ...process });
  if (contributions.length) chapters.push({ id: 'role', label: 'My role', title: row.role || 'What I did.', list: contributions });
  if (deliverables.length) chapters.push({ id: 'deliverables', label: 'Deliverables', title: 'What came out of it.', list: deliverables.map((d) => d.title) });
  if (outcomes.length) chapters.push({ id: 'outcome', label: 'Outcome', title: 'Where it landed.', rooms: outcomes.map((o) => ({ name: o.title, text: o.body || '' })) });
  if (row.tools?.length) chapters.push({ id: 'tools', label: 'Tools', title: 'Made with.', list: row.tools.map((t) => t.name) });

  // honest gaps: anything not written yet is listed as "still being written"
  const upcoming = row.is_placeholder
    ? []
    : [
        !row.problem && 'The question',
        !row.process && 'Process',
        !objectives.length && 'Objectives',
        !outcomes.length && 'Outcome',
        !gallery.length && 'Screens',
      ].filter(Boolean);

  const links = [
    row.live_url && { label: 'Live site', href: row.live_url },
    row.prototype_url && { label: 'Prototype', href: row.prototype_url },
    row.repo_url && { label: 'Code', href: row.repo_url },
  ].filter(Boolean);

  return {
    id: row.slug,
    dbId: row.id,
    slug: row.slug,
    title: row.title,
    letter: letterFor(row.title),
    description: row.summary || paragraphs(row.description)[0] || '',
    tags: tags.length ? tags : ['Uncategorised'],
    year: date ? String(date).slice(0, 4) : '',
    role: row.role || '',
    type: row.project_type || '',
    client: row.client || '',
    href: `/work/${row.slug}`,
    glyph: GLYPHS[index % GLYPHS.length],
    image,
    cover: image || COVERS[index % COVERS.length],
    coverAlt: row.thumbnail_alt || `${row.title} cover`,
    photo: null,
    gallery,
    colors: { soft: theme.soft || theme.bg, accent: theme.fg, stripe: theme.accent },
    theme,
    intro: row.intro_style || 'default',
    headline: row.headline || row.summary || '',
    chapters,
    features: (deliverables.length ? deliverables.map((d) => d.title) : objectives.length ? objectives : contributions).slice(0, 6),
    upcoming,
    links,
    isFeatured: Boolean(row.is_featured),
    isPublished: Boolean(row.is_published),
    isSample: Boolean(row.is_placeholder) && markSamples,
  };
}

export function toTool(t) {
  return {
    id: t.slug,
    name: t.name,
    category: t.category_label || '',
    kind: t.kind || 'tool',
    icon: t.icon || 'design',
    logo: mediaUrl(t.logo_path, t.logo_url),
    accent: t.accent || '#eeeeee',
    level: t.level ?? null,
  };
}

// everything the public pages need, in one object
export function shapePortfolio(raw) {
  const settings = raw.settings || {};
  const markSamples = settings.mark_placeholders !== false;
  const projects = (raw.projects || []).map((row, i) => toProject(row, i, { markSamples }));
  const profile = raw.profile || {};
  const email = profile.email || settings.contact_email || site.email;
  const bio = paragraphs(profile.bio);

  return {
    source: raw.source,
    projects,
    featured: projects.find((p) => p.isFeatured) || projects[0] || null,
    categories: ['All', ...Array.from(new Set(projects.flatMap((p) => p.tags)))],
    tools: (raw.tools || []).map(toTool),
    skills: raw.skills?.length ? raw.skills.map((s) => s.name) : staticSkills,
    services: settings.show_services === false ? [] : raw.services || [],
    testimonials:
      settings.show_testimonials === false
        ? []
        : (raw.testimonials || []).map((t) => ({ ...t, avatar: mediaUrl(t.avatar_path, t.avatar_url) })),
    profile: {
      name: profile.full_name || site.name,
      role: profile.role_title || site.role,
      headline: profile.headline || '',
      bio: bio.length ? bio : aboutIntro,
      location: profile.location || '',
      availability: profile.availability || '',
      avatar: mediaUrl(profile.avatar_path, profile.avatar_url),
      resume: profile.resume_url || '',
    },
    email,
    pages: Object.fromEntries((raw.pages || []).map((pg) => [pg.slug, pg])),
    pageList: raw.pages || [],
    processSteps: raw.processSteps || [],
    faqs: raw.faqs || [],
    socials: raw.socialLinks ? raw.socialLinks.map((s) => ({ label: s.label, href: s.url })) : site.socials,
    settings,
  };
}
