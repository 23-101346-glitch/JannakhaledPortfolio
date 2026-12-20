import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import Spinner from '../components/Spinner.jsx';
import { useToast } from '../components/Toasts.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import { deleteProject, listProjects, listRows, reorderRows, setProjectFlags } from '../../lib/api/admin.js';
import { errorMessage, mediaUrl } from '../../lib/supabase.js';

const STATUSES = [
  { value: 'all', label: 'All statuses' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
  { value: 'featured', label: 'Featured' },
  { value: 'sample', label: 'Sample projects' },
];
const SORTS = [
  { value: 'manual', label: 'Site order' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'updated', label: 'Recently edited' },
  { value: 'created', label: 'Newest first' },
];
const count = (rel) => rel?.[0]?.count ?? 0;

export default function Projects() {
  const toast = useToast();
  const confirm = useConfirm();
  const [projects, setProjects] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('manual');

  const load = useCallback(() => {
    Promise.all([listProjects(), listRows('categories')])
      .then(([rows, cats]) => {
        setProjects(rows);
        setCategories(cats);
        setError('');
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    if (!projects) return [];
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (q && !`${p.title} ${p.slug} ${p.summary || ''}`.toLowerCase().includes(q)) return false;
      if (category === 'none' && p.category_id) return false;
      if (category !== 'all' && category !== 'none' && p.category_id !== category) return false;
      if (status === 'published' && !p.is_published) return false;
      if (status === 'draft' && p.is_published) return false;
      if (status === 'featured' && !p.is_featured) return false;
      if (status === 'sample' && !p.is_placeholder) return false;
      return true;
    });
    if (sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'updated') list.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    if (sort === 'created') list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return list;
  }, [projects, search, category, status, sort]);

  // reordering only makes sense on the full list in site order
  const canReorder = sort === 'manual' && !search && category === 'all' && status === 'all';
  const filtered = Boolean(search) || category !== 'all' || status !== 'all';

  const flag = async (p, key) => {
    try {
      await setProjectFlags(p.id, { [key]: !p[key] });
      setProjects((list) => list.map((x) => (x.id === p.id ? { ...x, [key]: !x[key] } : x)));
      toast.success(key === 'is_published' ? (p.is_published ? `“${p.title}” is now a draft.` : `“${p.title}” is live.`) : p.is_featured ? 'Removed from featured.' : 'Featured on the home page.');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const move = async (i, dir) => {
    const next = [...projects];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setProjects(next);
    try {
      await reorderRows('projects', next.map((p) => p.id));
    } catch (err) {
      toast.error(errorMessage(err));
      load();
    }
  };

  const remove = async (p) => {
    const images = count(p.project_images);
    const tools = count(p.project_tools);
    const ok = await confirm({
      title: `Delete “${p.title}”?`,
      message: `This also deletes its ${images} image${images === 1 ? '' : 's'} (and the files in storage), its ${tools} tool link${tools === 1 ? '' : 's'} and its objectives/outcomes. The tools and the category themselves stay. This can’t be undone.`,
    });
    if (!ok) return;
    try {
      await deleteProject(p.id);
      setProjects((list) => list.filter((x) => x.id !== p.id));
      toast.success(`Deleted “${p.title}”.`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const clear = () => {
    setSearch('');
    setCategory('all');
    setStatus('all');
    setSort('manual');
  };

  return (
    <div className="adm-stack-lg">
      <PageHead title="Projects" intro="Site order is the order on the website. Only published projects are visible to visitors.">
        <Link className="adm-btn" to="/admin/projects/new">
          New project
        </Link>
      </PageHead>

      <div className="adm-toolbar" role="search">
        <input className="adm-input adm-search" type="search" placeholder="Search projects…" aria-label="Search projects" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="adm-input" aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">Uncategorised</option>
        </select>
        <select className="adm-input" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select className="adm-input" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {(filtered || sort !== 'manual') && (
          <button type="button" className="adm-btn adm-btn-small adm-btn-ghost" onClick={clear}>
            Clear
          </button>
        )}
      </div>

      {error && (
        <div className="adm-card adm-empty">
          <p className="adm-error">{error}</p>
          <button type="button" className="adm-btn adm-btn-small" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {!projects && !error && <Spinner />}
      {projects?.length === 0 && <div className="adm-card adm-empty">No projects yet — create your first one.</div>}
      {projects?.length > 0 && shown.length === 0 && (
        <div className="adm-card adm-empty">
          <p>No projects match.</p>
          <button type="button" className="adm-btn adm-btn-small adm-btn-ghost" onClick={clear}>
            Clear filters
          </button>
        </div>
      )}

      {shown.length > 0 && (
        <>
          <p className="adm-muted adm-small" aria-live="polite">
            {shown.length} of {projects.length} project{projects.length === 1 ? '' : 's'}
          </p>
          <div className="adm-tablewrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col" aria-label="Thumbnail" />
                  <th scope="col">Project</th>
                  <th scope="col">Category</th>
                  <th scope="col">Published</th>
                  <th scope="col">Featured</th>
                  <th scope="col" className="adm-th-actions">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => {
                  const i = projects.indexOf(p);
                  const cover = mediaUrl(p.thumbnail_path, p.thumbnail_url);
                  return (
                    <tr key={p.id}>
                      <td className="adm-td-thumb">{cover ? <img src={cover} alt="" /> : <span className="adm-thumbempty" />}</td>
                      <td>
                        <Link className="adm-link adm-strong" to={`/admin/projects/${p.id}`}>
                          {p.title}
                        </Link>
                        {p.is_placeholder && <span className="adm-pill adm-pill-sample">sample</span>}
                        <div className="adm-muted adm-small">
                          /work/{p.slug} · {count(p.project_images)} images · {count(p.project_tools)} tools
                        </div>
                      </td>
                      <td>{p.category?.name || <span className="adm-muted">Uncategorised</span>}</td>
                      <td>
                        <button type="button" role="switch" aria-checked={p.is_published} className={p.is_published ? 'adm-switch adm-switch-on' : 'adm-switch'} onClick={() => flag(p, 'is_published')}>
                          <span className="adm-switchknob" />
                          <span className="sronly">Published</span>
                        </button>
                      </td>
                      <td>
                        <button type="button" role="switch" aria-checked={p.is_featured} className={p.is_featured ? 'adm-switch adm-switch-on' : 'adm-switch'} onClick={() => flag(p, 'is_featured')}>
                          <span className="adm-switchknob" />
                          <span className="sronly">Featured</span>
                        </button>
                      </td>
                      <td className="adm-td-actions">
                        {canReorder && (
                          <>
                            <button type="button" className="adm-iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.title} up`}>
                              ↑
                            </button>
                            <button type="button" className="adm-iconbtn" onClick={() => move(i, 1)} disabled={i === projects.length - 1} aria-label={`Move ${p.title} down`}>
                              ↓
                            </button>
                          </>
                        )}
                        <a className="adm-btn adm-btn-small adm-btn-ghost" href={`/work/${p.slug}`} target="_blank" rel="noreferrer">
                          View
                        </a>
                        <Link className="adm-btn adm-btn-small adm-btn-ghost" to={`/admin/projects/${p.id}`}>
                          Edit
                        </Link>
                        <button type="button" className="adm-btn adm-btn-small adm-btn-dangerghost" onClick={() => remove(p)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
