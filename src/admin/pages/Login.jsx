import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { errorMessage } from '../../lib/supabase.js';

export default function Login() {
  const { session, isAdmin, status, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const from = location.state?.from && location.state.from.startsWith('/admin') ? location.state.from : '/admin';

  if (status === 'ready' && session && isAdmin) return <Navigate to={from} replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    if (!email || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err?.message === 'Invalid login credentials' ? 'That email and password don’t match.' : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-auth">
      <form className="adm-authcard" onSubmit={onSubmit} noValidate>
        <p className="adm-eyebrow">Portfolio admin</p>
        <h1 className="adm-authtitle">Sign in</h1>
        <label className="adm-field">
          <span className="adm-label">Email</span>
          <input className="adm-input" name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label className="adm-field">
          <span className="adm-label">Password</span>
          <input className="adm-input" name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p className="adm-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="adm-btn adm-btn-wide" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <a className="adm-link adm-muted" href="/">
          ← Back to the site
        </a>
      </form>
    </div>
  );
}
