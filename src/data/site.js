// Your details in one place — every page reads from here.
// Replace the placeholders with your real address and profile links.
import { art } from './artworks.js';

const site = {
  name: 'Janna',
  role: 'UX/UI & web designer',
  email: 'janna2khaledeissa@gmail.com',
  socials: [
    { label: 'Behance', href: 'https://www.behance.net/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
    { label: 'Instagram', href: 'https://www.instagram.com/' },
  ],
};

// the preview image that floats up when a page's name is hovered in the menu (by page slug)
export const pageImages = {
  home: art.vessel,
  work: art.monolith,
  about: art.type,
  services: art.capsules,
  process: art.stack,
  toolbox: art.cubes,
  index: art.arches,
  faq: art.bloom,
  colophon: art.orbit,
  contact: art.droplet,
};

export const pagePath = (slug) => (slug === 'home' ? '/' : `/${slug}`);

// fallback navigation (the real list comes from the `pages` table)
export const pages = [
  { path: '/', label: 'Home', note: 'Start here', image: art.vessel },
  { path: '/work', label: 'Work', note: 'Projects & case studies', image: art.monolith },
  { path: '/about', label: 'About', note: 'Who’s behind this', image: art.type },
  { path: '/contact', label: 'Contact', note: 'Say hi', image: art.droplet },
];

export default site;
