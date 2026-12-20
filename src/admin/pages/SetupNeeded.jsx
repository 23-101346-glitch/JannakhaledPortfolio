// Shown at /admin when the site has no Supabase keys yet — honest about what's missing.
export default function SetupNeeded() {
  return (
    <div className="adm-auth">
      <div className="adm-authcard">
        <p className="adm-eyebrow">Admin</p>
        <h1 className="adm-authtitle">Connect Supabase first</h1>
        <p className="adm-muted">The dashboard needs your Supabase project. Add these two values to a <code>.env</code> file in the project folder, then restart <code>npm run dev</code> (or add them to your host’s environment variables):</p>
        <pre className="adm-code">{`VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key`}</pre>
        <p className="adm-muted">
          Both are in Supabase → Project Settings → API. Never use the <strong>service_role</strong> key here. The full steps are in <code>docs/SETUP.md</code>.
        </p>
        <a className="adm-btn adm-btn-ghost" href="/">
          ← Back to the site
        </a>
      </div>
    </div>
  );
}
