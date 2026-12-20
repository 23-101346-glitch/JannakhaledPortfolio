import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import Spinner from '../components/Spinner.jsx';
import { fetchStats, listMessages, listProjects } from '../../lib/api/admin.js';
import { errorMessage } from '../../lib/supabase.js';

const TILES = [
  { key: 'published', label: 'Published projects', to: '/admin/projects' },
  { key: 'drafts', label: 'Drafts', to: '/admin/projects' },
  { key: 'messages_new', label: 'Unread messages', to: '/admin/messages' },
  { key: 'categories', label: 'Categories', to: '/admin/categories' },
  { key: 'tools', label: 'Tools', to: '/admin/tools' },
  { key: 'images', label: 'Project images', to: '/admin/projects' },
  { key: 'placeholders', label: 'Sample projects to replace', to: '/admin/projects' },
  { key: 'uncategorised', label: 'Uncategorised projects', to: '/admin/projects' },
];

const ago = (iso) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString();
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recentProjects, setRecentProjects] = useState([]);
  const [recentMessages, setRecentMessages] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchStats(), listProjects(), listMessages()])
      .then(([s, projects, messages]) => {
        setStats(s);
        setRecentProjects([...projects].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5));
        setRecentMessages(messages.slice(0, 5));
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  return (
    <div className="adm-stack-lg">
      <PageHead title="Dashboard" intro="Everything on the public site comes from here.">
        <Link className="adm-btn" to="/admin/projects/new">
          New project
        </Link>
      </PageHead>

      {error && <div className="adm-card adm-error">{error}</div>}
      {!stats && !error && <Spinner />}
      {stats && (
        <>
          {stats.placeholders > 0 && (
            <div className="adm-card adm-notice">
              <strong>
                {stats.placeholders} sample project{stats.placeholders > 1 ? 's are' : ' is'} still in the database.
              </strong>{' '}
              Project 1–5 are placeholders. When a real project is ready, open a sample, replace its text and images and untick “Sample project” — or create a new project and delete the sample.
            </div>
          )}
          <ul className="adm-tiles">
            {TILES.map((t) => (
              <li key={t.key}>
                <Link className={t.key === 'messages_new' && stats[t.key] > 0 ? 'adm-tile adm-tile-hot' : 'adm-tile'} to={t.to}>
                  <span className="adm-tilenum">{stats[t.key] ?? 0}</span>
                  <span className="adm-tilelabel">{t.label}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="adm-twocol">
            <section className="adm-card" aria-labelledby="recentprojects">
              <h2 className="adm-subtitle" id="recentprojects">
                Recently edited projects
              </h2>
              {recentProjects.length === 0 ? (
                <p className="adm-muted">No projects yet.</p>
              ) : (
                <ul className="adm-activity">
                  {recentProjects.map((p) => (
                    <li key={p.id}>
                      <span>
                        <Link className="adm-link" to={`/admin/projects/${p.id}`}>
                          {p.title}
                        </Link>{' '}
                        <span className="adm-muted adm-small">{p.is_published ? 'published' : 'draft'}</span>
                      </span>
                      <span className="adm-muted adm-small">{ago(p.updated_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="adm-card" aria-labelledby="recentmessages">
              <h2 className="adm-subtitle" id="recentmessages">
                Latest messages
              </h2>
              {recentMessages.length === 0 ? (
                <p className="adm-muted">No messages yet — they arrive from the Contact page.</p>
              ) : (
                <ul className="adm-activity">
                  {recentMessages.map((m) => (
                    <li key={m.id}>
                      <span>
                        <Link className="adm-link" to="/admin/messages">
                          {m.name}
                        </Link>{' '}
                        <span className="adm-muted adm-small">{m.subject || m.message}</span>
                      </span>
                      <span className={m.status === 'new' ? 'adm-pill adm-pill-new' : 'adm-pill'}>{m.status === 'new' ? 'unread' : m.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
