// The starting content for the database — ONE source for two outputs:
//   node supabase/seed/build.mjs  →  supabase/seed.sql            (load into Supabase)
//                                 →  src/data/fallback.json       (shown only if Supabase isn't configured)
//
// Project 1–5 are SAMPLE projects (is_placeholder = true). Replace them from the
// admin dashboard when your real work is ready. Your four in-progress projects
// (Artlock, Mystery Hotel, Admove, Playground) are kept as unpublished drafts.

const sample = (n) => `Sample text for Project ${n}.`;

export const categories = [
  { slug: 'web-design', name: 'Web design', description: 'Websites and landing pages.' },
  { slug: 'ux-ui', name: 'UX/UI', description: 'Apps, flows and interfaces.' },
  { slug: 'branding', name: 'Branding', description: 'Identity and visual systems.' },
  { slug: 'interaction', name: 'Interaction', description: 'Motion, games and playful UI.' },
  { slug: 'front-end', name: 'Front-end', description: 'Designed and built in code.' },
];

export const tools = [
  { slug: 'figma', name: 'Figma', kind: 'software', category_label: 'Interface design', icon: 'design', accent: '#dff36b', logo_url: '/tools/figma.svg' },
  { slug: 'vscode', name: 'Visual Studio Code', kind: 'software', category_label: 'Code editor', icon: 'code', accent: '#cfe2ff', logo_url: '/tools/vscode.svg' },
  { slug: 'blender', name: 'Blender', kind: 'software', category_label: '3D & motion', icon: '3d', accent: '#ffd2c2', logo_url: '/tools/blender.svg' },
  { slug: 'illustrator', name: 'Adobe Illustrator', kind: 'software', category_label: 'Vector & brand', icon: 'vector', accent: '#ffcf6b', logo_url: '/tools/illustrator.svg' },
  { slug: 'html', name: 'HTML', kind: 'language', category_label: 'Structure', icon: 'markup', accent: '#ffd9c7', logo_url: '/tools/html.svg' },
  { slug: 'css', name: 'CSS', kind: 'language', category_label: 'Style & layout', icon: 'style', accent: '#d9ecff', logo_url: '/tools/css.svg' },
  { slug: 'javascript', name: 'JavaScript', kind: 'language', category_label: 'Interaction', icon: 'script', accent: '#fff0a8', logo_url: '/tools/javascript.svg' },
  { slug: 'react', name: 'React', kind: 'framework', category_label: 'Components', icon: 'components', accent: '#cdf3ee', logo_url: '/tools/react.svg' },
];

const themes = [
  { bg: '#a3121c', fg: '#f5efe2', muted: '#e9b9b0', accent: '#f5efe2', accent2: '#ffcf6b' },
  { bg: '#101114', fg: '#f2f2ee', muted: '#9a9a94', accent: '#d5ff45', accent2: '#9a8cff' },
  { bg: '#cfe2ff', fg: '#0b0b0b', muted: '#4b5568', accent: '#ff6a1a', accent2: '#2f5bff' },
  { bg: '#ffd2c2', fg: '#0b0b0b', muted: '#6a4a40', accent: '#2f5bff', accent2: '#a3121c' },
  { bg: '#f5efe2', fg: '#0b0b0b', muted: '#6b6960', accent: '#a3121c', accent2: '#0b0b0b' },
];
const intros = ['default', 'blur', 'ticker', 'bounce', 'flashlight'];
const sampleCategories = ['web-design', 'ux-ui', 'branding', 'interaction', 'front-end'];
const sampleTools = [['figma', 'react', 'css'], ['figma', 'illustrator'], ['figma', 'html', 'css', 'javascript'], ['react', 'javascript', 'blender'], ['figma', 'react']];

const placeholders = [1, 2, 3, 4, 5].map((n) => ({
  slug: `project-${n}`,
  title: `Project ${n}`,
  project_type: 'Sample type — e.g. Website',
  target_audience: 'Sample audience — describe who this project is for.',
  summary: 'Sample project — a placeholder that shows how a case study will look.',
  headline: 'Sample headline — replace me.',
  description:
    `This is placeholder content for Project ${n}. It shows how a project page looks with real text and images. ` +
    'Replace it from the admin dashboard with your project’s overview: what it is, who it is for and why it exists.',
  problem: `${sample(n)} Describe the problem or question this project answers.`,
  process: `${sample(n)} Walk through how you got from research to the final design — sketches, wireframes, testing, iterations.`,
  role: 'Sample role — e.g. UX/UI designer & front-end developer',
  client: null,
  is_published: true,
  is_featured: n === 1,
  is_placeholder: true,
  sort_order: n - 1,
  thumbnail_url: `/placeholders/project-${n}.jpg`,
  thumbnail_alt: `Project ${n} — sample cover image`,
  theme: themes[n - 1],
  intro_style: intros[n - 1],
  category: sampleCategories[n - 1],
  tools: sampleTools[n - 1],
  objectives: [`Sample objective one for Project ${n}`, 'Sample objective two', 'Sample objective three'],
  contributions: ['Sample contribution — research', 'Sample contribution — UX/UI design', 'Sample contribution — front-end build'],
  outcomes: [
    { kind: 'deliverable', title: 'Sample deliverable — responsive website', body: null },
    { kind: 'deliverable', title: 'Sample deliverable — design system', body: null },
    { kind: 'outcome', title: 'Sample outcome', body: 'Replace with what the project achieved. Only add results you can stand behind.' },
  ],
  images: [
    { kind: 'wireframe', url: `/placeholders/project-${n}-wireframe.jpg`, alt: `Project ${n} — sample wireframe`, caption: 'Sample wireframe' },
    { kind: 'final_ui', url: `/placeholders/project-${n}-screen.jpg`, alt: `Project ${n} — sample screen`, caption: 'Sample final screen' },
  ],
}));

// your real projects, as you described them — kept as drafts until you finish them
const drafts = [
  {
    slug: 'artlock', title: 'Artlock', summary: 'Protecting digital work — product, brand & pitch.', headline: 'Share the work. Keep it yours.',
    description: 'Artlock (a working title) is my graduation project — an app that helps digital creators protect their artwork: upload it and decide exactly how much of it the world gets to see.',
    problem: 'How do you share digital work without giving it away? It can’t block a screenshot on another platform — so the goal is that when someone does screenshot the work, what they get comes out blurry.',
    role: 'Graduation project · UX/UI, brand, pitch', theme: { bg: '#101114', fg: '#f2f2ee', muted: '#9a9a94', accent: '#d5ff45', accent2: '#9a8cff' }, intro_style: 'blur',
    category: 'ux-ui', tools: ['figma'],
    outcomes: ['Upload your work', 'Protected previews', 'Personalized watermarks', 'Restricted links', 'Access control', 'Ownership evidence'].map((t) => ({ kind: 'deliverable', title: t, body: null })),
    thumbnail_url: '/placeholders/art-artlock.jpg',
  },
  {
    slug: 'mystery-hotel', title: 'Mystery Hotel', summary: 'A browser horror escape room, built in React.', headline: 'Check in. Try to check out.',
    description: 'A multi-room, puzzle-driven escape room that runs in the browser. Dark gothic horror: deep blacks, warm gold, candlelight and antique textures.',
    process: 'Level 1 — The Lobby: a puzzle chain with a code hidden in Roman numerals, an inventory and seven modal dialogs, with sound made through the Web Audio API.\nLevel 3 — The Forgotten Ballroom: the guests, the mirror and the music box.\nLevel 4 — The Clock: gear repair by drag and drop, clock hands with chimes, a hidden compartment.\nEndless mode — Blackout: from round five you play with a flashlight that follows your cursor.',
    role: 'Game design, UI & front-end', theme: { bg: '#0c0a08', fg: '#efe6d2', muted: '#9c907a', accent: '#c9a24a', accent2: '#e8261c' }, intro_style: 'flashlight',
    category: 'interaction', tools: ['react', 'javascript', 'css'],
    contributions: ['A persistent audio engine that survives moving between rooms', 'A timer that carries on from room to room', 'An animated level-select screen', 'A cinematic dark-gold victory screen'],
    thumbnail_url: '/placeholders/art-mystery-hotel.jpg',
  },
  {
    slug: 'admove', title: 'Admove', summary: 'A marketplace for moving LED-screen advertising.', headline: 'Advertising that drives around town.',
    description: 'A two-sided marketplace: advertisers book vehicles carrying LED screens, and the operators who drive them earn from every booking. Egypt, Greater Cairo first. Advertiser app, driver app and admin dashboard. For a five-week visual identity project it became AIM — Advertising in Motion — where the LED screen becomes interactive when the vehicle stops.',
    role: 'UX/UI & visual identity', theme: { bg: '#cfe2ff', fg: '#0b0b0b', muted: '#4b5568', accent: '#ff6a1a', accent2: '#2f5bff' }, intro_style: 'ticker',
    category: 'ux-ui', tools: ['figma', 'illustrator'],
    outcomes: ['Advertiser app', 'Driver app', 'Admin dashboard'].map((t) => ({ kind: 'deliverable', title: t, body: null })),
    thumbnail_url: '/placeholders/art-admove.jpg',
  },
  {
    slug: 'playground', title: 'Playground', summary: 'Web toys, shaders and small experiments.', headline: 'Small things, made for the fun of it.',
    description: 'Where I try things before they become projects — interfaces, motion and little web toys, mostly React and CSS, sometimes a shader.',
    role: 'Design & front-end', theme: { bg: '#ffd2c2', fg: '#0b0b0b', muted: '#6a4a40', accent: '#2f5bff', accent2: '#a3121c' }, intro_style: 'bounce',
    category: 'front-end', tools: ['react', 'css', 'javascript', 'blender'],
    thumbnail_url: '/placeholders/art-playground.jpg',
  },
].map((p, i) => ({
  is_published: false, is_featured: false, is_placeholder: false, sort_order: 10 + i, client: null, problem: null, process: null, project_type: null, target_audience: null,
  thumbnail_alt: `${p.title} cover (placeholder artwork)`, objectives: [], contributions: [], outcomes: [], images: [], ...p,
}));

export const projects = [...placeholders, ...drafts];

export const profile = {
  full_name: 'Janna',
  role_title: 'UX/UI & web designer',
  headline: 'A UX/UI designer who also builds what she designs.',
  short_bio: 'I’m Janna, a UX/UI designer who loves the space where design turns into something you can actually play with.',
  bio: 'I’m Janna, a UX/UI designer who loves the space where design turns into something you can actually play with.\n\nMost of what I make starts in Figma and ends up in React — browser games, interactive sites and the odd experiment — with as much atmosphere as I can fit in.',
  location: null,
  email: 'hello@yourname.com',
  availability: null,
};

export const socialLinks = [
  { label: 'Behance', url: 'https://www.behance.net/' },
  { label: 'LinkedIn', url: 'https://www.linkedin.com/' },
  { label: 'Instagram', url: 'https://www.instagram.com/' },
];

export const skills = [
  ['UX research', 'Design'], ['Wireframing', 'Design'], ['UI design', 'Design'], ['Prototyping', 'Design'],
  ['Interaction design', 'Design'], ['Motion', 'Design'], ['Visual identity', 'Design'],
  ['Front-end · React', 'Development'], ['Game UI', 'Development'], ['3D', 'Other'],
].map(([name, group_name]) => ({ name, group_name }));

export const services = [
  { title: 'UX/UI design', description: 'Research, flows, wireframes and polished interfaces for apps and websites.' },
  { title: 'Web design & front-end', description: 'Websites designed and then built in React, with motion that has a reason.' },
  { title: 'Interactive prototypes', description: 'Clickable, testable prototypes — from Figma to working code.' },
];

export const settings = [
  { key: 'site_title', value: 'Janna — UX/UI & web designer', is_public: true },
  { key: 'meta_description', value: 'Portfolio of Janna, a UX/UI designer who builds what she designs.', is_public: true },
  { key: 'contact_email', value: 'hello@yourname.com', is_public: true },
  { key: 'show_testimonials', value: true, is_public: true },
  { key: 'show_services', value: true, is_public: true },
  { key: 'mark_placeholders', value: true, is_public: true },
];
