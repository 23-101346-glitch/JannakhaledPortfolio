import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchPortfolio } from '../lib/api/content.js';
import { shapePortfolio } from './portfolio.js';
import site from './site.js';

const PortfolioContext = createContext(null);

// Loads the public content once (during the preloader) and shares it with every page.
export function PortfolioProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const raw = await fetchPortfolio();
      setState({ status: 'ready', data: shapePortfolio(raw), error: null });
    } catch (error) {
      console.error('[portfolio] could not load content', error);
      setState({ status: 'error', data: null, error });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(() => ({ ...state, reload: load }), [state, load]);
  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error('usePortfolio must be used inside <PortfolioProvider>');
  return ctx;
}

// contact details for the chrome (menu, footer) — falls back to site.js while loading
export function useSiteInfo() {
  const { data } = usePortfolio();
  return {
    name: data?.profile.name || site.name,
    role: data?.profile.role || site.role,
    email: data?.email || site.email,
    socials: data?.socials || site.socials,
  };
}
