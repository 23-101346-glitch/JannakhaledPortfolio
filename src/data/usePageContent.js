import { useEffect } from 'react';
import { usePortfolio } from './PortfolioContext.jsx';
import { pageDefaults } from './pageDefaults.js';

// One page's copy from the Supabase `pages` table (falls back to the same words while
// loading), and the browser tab title / description that go with it.
export default function usePageContent(slug) {
  const { data, status } = usePortfolio();
  const fromDb = data?.pages?.[slug];
  const page = { ...pageDefaults[slug], ...(fromDb || {}), body: { ...(pageDefaults[slug]?.body || {}), ...(fromDb?.body || {}) } };

  useEffect(() => {
    if (page.seo_title) document.title = page.seo_title;
    const meta = document.querySelector('meta[name="description"]');
    if (meta && page.seo_description) meta.setAttribute('content', page.seo_description);
  }, [page.seo_title, page.seo_description]);

  return { page, fromDatabase: Boolean(fromDb), status };
}

// pages for the menu, in order — from the database when it's there
export function useMenuPages() {
  const { data } = usePortfolio();
  const list = data?.pageList?.length ? data.pageList : Object.entries(pageDefaults).map(([slug, p]) => ({ slug, ...p }));
  return [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}
