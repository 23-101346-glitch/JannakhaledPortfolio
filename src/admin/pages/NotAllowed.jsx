import { useAuth } from '../AuthContext.jsx';

// signed in, but this account isn't in the admins table
export default function NotAllowed() {
  const { user, signOut } = useAuth();
  return (
    <div className="adm-auth">
      <div className="adm-authcard">
        <p className="adm-eyebrow">Admin</p>
        <h1 className="adm-authtitle">This account can’t edit the site</h1>
        <p className="adm-muted">
          You’re signed in as <strong>{user?.email}</strong>, but it isn’t on the admin list. Add it in the Supabase SQL editor (see <code>docs/SETUP.md</code>, step 4), then sign in again.
        </p>
        <div className="adm-row">
          <button type="button" className="adm-btn" onClick={signOut}>
            Sign out
          </button>
          <a className="adm-btn adm-btn-ghost" href="/">
            Back to the site
          </a>
        </div>
      </div>
    </div>
  );
}
