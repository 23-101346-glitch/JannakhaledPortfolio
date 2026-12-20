import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { checkIsAdmin, signIn as apiSignIn, signOut as apiSignOut } from '../lib/api/admin.js';

const AuthContext = createContext(null);

// Keeps the Supabase session (it survives reloads and refreshes its token by itself)
// and asks the database whether this user is an admin.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | ready

  const resolve = useCallback(async (next) => {
    setSession(next);
    if (!next) {
      setIsAdmin(false);
      setStatus('ready');
      return;
    }
    try {
      setIsAdmin(await checkIsAdmin());
    } catch {
      setIsAdmin(false);
    }
    setStatus('ready');
  }, []);

  useEffect(() => {
    if (!supabase) {
      setStatus('ready');
      return undefined;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => alive && resolve(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (!alive) return;
      // token refreshes keep the same user — no need to re-check admin rights
      if (event === 'TOKEN_REFRESHED') setSession(next);
      else if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // run outside the auth callback (supabase-js recommends not awaiting inside it)
        setTimeout(() => alive && resolve(next), 0);
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [resolve]);

  const signIn = useCallback(async (email, password) => {
    const { session: next } = await apiSignIn(email, password);
    setStatus('loading');
    await resolve(next);
  }, [resolve]);

  const signOut = useCallback(async () => {
    await apiSignOut();
    await resolve(null);
  }, [resolve]);

  const value = useMemo(() => ({ session, user: session?.user ?? null, isAdmin, status, signIn, signOut }), [session, isAdmin, status, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
