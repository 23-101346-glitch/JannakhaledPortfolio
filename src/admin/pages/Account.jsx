import { useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import { useAuth } from '../AuthContext.jsx';
import { useToast } from '../components/Toasts.jsx';
import { changePassword } from '../../lib/api/admin.js';
import { errorMessage } from '../../lib/supabase.js';

const MIN = 10;

// change the signed-in admin's password (Supabase Auth keeps it hashed)
export default function Account() {
  const { user } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const password = String(form.get('password') || '');
    const confirm = String(form.get('confirm') || '');
    if (password.length < MIN) return setError(`Use at least ${MIN} characters.`);
    if (password !== confirm) return setError('The two passwords don’t match.');
    setBusy(true);
    setError('');
    try {
      await changePassword(password);
      formEl.reset();
      toast.success('Password changed. Use the new one next time you sign in.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-stack-lg">
      <PageHead title="Your account" intro={`Signed in as ${user?.email}.`} />
      <form className="adm-card adm-form adm-narrow" onSubmit={onSubmit} noValidate>
        <h2 className="adm-subtitle">Change password</h2>
        <label className="adm-field">
          <span className="adm-label">New password</span>
          <input className="adm-input" name="password" type="password" autoComplete="new-password" minLength={MIN} required />
          <span className="adm-muted adm-small">At least {MIN} characters.</span>
        </label>
        <label className="adm-field">
          <span className="adm-label">Repeat it</span>
          <input className="adm-input" name="confirm" type="password" autoComplete="new-password" required />
        </label>
        {error && (
          <p className="adm-error" role="alert">
            {error}
          </p>
        )}
        <div className="adm-row">
          <button type="submit" className="adm-btn" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </div>
      </form>
    </div>
  );
}
