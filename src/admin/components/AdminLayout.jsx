import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { useToast } from './Toasts.jsx';
import { countNewMessages, watchMessages } from '../../lib/api/admin.js';

const LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/projects', label: 'Projects' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/tools', label: 'Tools' },
  { to: '/admin/skills', label: 'Skills' },
  { to: '/admin/services', label: 'Services' },
  { to: '/admin/testimonials', label: 'Testimonials' },
  { to: '/admin/profile', label: 'Profile & links' },
  { to: '/admin/messages', label: 'Messages', badge: true },
  { to: '/admin/media', label: 'Media library' },
  { to: '/admin/settings', label: 'Settings' },
];

// sidebar + content; also listens for new contact messages
export default function AdminLayout() {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  // unread count: on load, every minute, and instantly when a message arrives
  useEffect(() => {
    let alive = true;
    const refresh = () => countNewMessages().then((n) => alive && setUnread(n)).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('adm:messages-changed', refresh);
    const stop = watchMessages((m) => {
      toast.info(`New message from ${m.name}`);
      refresh();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('adm:messages-changed', refresh);
      stop();
    };
  }, [toast]);

  return (
    <div className={menuOpen ? 'adm-shell adm-shell-menu' : 'adm-shell'}>
      <aside className="adm-side">
        <div className="adm-brand">
          <span className="adm-brandmark" aria-hidden="true">
            J
          </span>
          <span>Portfolio admin</span>
        </div>
        <button type="button" className="adm-menubtn" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
          {menuOpen ? 'Close' : 'Menu'}
        </button>
        <nav className="adm-nav" aria-label="Admin">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? 'adm-navlink adm-navlink-on' : 'adm-navlink')}>
              <span>{l.label}</span>
              {l.badge && unread > 0 && <span className="adm-badge">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="adm-sidefoot">
          <a className="adm-navlink" href="/" target="_blank" rel="noreferrer">
            View the site ↗
          </a>
          <NavLink to="/admin/account" className={({ isActive }) => (isActive ? 'adm-navlink adm-navlink-on' : 'adm-navlink')}>
            Change password
          </NavLink>
          <p className="adm-muted adm-small" title={user?.email}>
            {user?.email}
          </p>
          <button type="button" className="adm-btn adm-btn-ghost adm-btn-wide" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="adm-main">
        <Outlet />
      </main>
    </div>
  );
}
