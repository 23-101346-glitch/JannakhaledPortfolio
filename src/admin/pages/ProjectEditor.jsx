import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageHead from '../components/PageHead.jsx';
import Spinner from '../components/Spinner.jsx';
import ImageField from '../components/ImageField.jsx';
import { useToast } from '../components/Toasts.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import { validate, slugify } from '../components/validate.js';
import {
  addProjectImage,
  clearProjectThumbnail,
  deleteProject,
  deleteProjectImage,
  getProject,
  listRows,
  reorderRows,
  saveProject,
  setProjectThumbnail,
  updateRow,
  validateFile,
} from '../../lib/api/admin.js';
import { errorMessage, mediaUrl } from '../../lib/supabase.js';

const THEME_KEYS = [
  { key: 'bg', label: 'Background', fallback: '#f5efe2' },
  { key: 'fg', label: 'Text', fallback: '#0b0b0b' },
  { key: 'muted', label: 'Muted text', fallback: '#6b6960' },
  { key: 'accent', label: 'Accent', fallback: '#a3121c' },
  { key: 'accent2', label: 'Second accent', fallback: '#0b0b0b' },
];
const INTROS = [
  { value: 'default', label: 'Default — letters rise' },
  { value: 'blur', label: 'Blur — frosted cover, cursor peeks' },
  { value: 'flashlight', label: 'Flashlight — dark, cursor is the light' },
  { value: 'ticker', label: 'Ticker — headline runs across' },
  { value: 'bounce', label: 'Bounce — letters drop in' },
];
const IMAGE_KINDS = [
  { value: 'gallery', label: 'Gallery' },
  { value: 'wireframe', label: 'Wireframe' },
  { value: 'final_ui', label: 'Final UI' },
  { value: 'process', label: 'Process' },
];

const RULES = [
  { name: 'title', label: 'Title', required: true, maxLength: 120 },
  { name: 'slug', label: 'Slug', type: 'slug', required: true, maxLength: 80 },
  { name: 'summary', label: 'Summary', maxLength: 280 },
  { name: 'headline', label: 'Headline', maxLength: 160 },
  { name: 'role', label: 'Role', maxLength: 160 },
  { name: 'client', label: 'Client', maxLength: 120 },
  { name: 'project_type', label: 'Project type', maxLength: 80 },
  { name: 'target_audience', label: 'Target audience', maxLength: 1000 },
  { name: 'description', label: 'Overview', maxLength: 10000 },
  { name: 'problem', label: 'Problem', maxLength: 6000 },
  { name: 'process', label: 'Process', maxLength: 10000 },
  { name: 'thumbnail_alt', label: 'Cover description', maxLength: 200 },
  { name: 'live_url', label: 'Live site', type: 'url', maxLength: 500 },
  { name: 'prototype_url', label: 'Prototype', type: 'url', maxLength: 500 },
  { name: 'repo_url', label: 'Code', type: 'url', maxLength: 500 },
  ...THEME_KEYS.map((t) => ({ name: `theme_${t.key}`, label: t.label, type: 'color' })),
];

const EMPTY = {
  id: null,
  title: '',
  slug: '',
  summary: '',
  headline: '',
  description: '',
  problem: '',
  process: '',
  role: '',
  client: '',
  project_type: '',
  target_audience: '',
  start_date: '',
  end_date: '',
  is_published: false,
  is_featured: false,
  is_placeholder: false,
  thumbnail_alt: '',
  theme: {},
  intro_style: 'default',
  live_url: '',
  prototype_url: '',
  repo_url: '',
  category_id: '',
  tool_ids: [],
  objectives: [],
  contributions: [],
  outcomes: [],
  images: [],
};

// ── small editors ───────────────────────────────────────────────────────────

function TextList({ label, items, onChange, placeholder, max = 500 }) {
  const update = (i, body) => onChange(items.map((it, j) => (j === i ? { ...it, body } : it)));
  const move = (i, d) => {
    const next = [...items];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <fieldset className="adm-fieldset">
      <legend className="adm-label">{label}</legend>
      {items.map((it, i) => (
        <div className="adm-listrow" key={i}>
          <input className="adm-input" value={it.body} maxLength={max} placeholder={placeholder} onChange={(e) => update(i, e.target.value)} aria-label={`${label} ${i + 1}`} />
          <button type="button" className="adm-iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
            ↑
          </button>
          <button type="button" className="adm-iconbtn" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move down">
            ↓
          </button>
          <button type="button" className="adm-iconbtn" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove">
            ×
          </button>
        </div>
      ))}
      <button type="button" className="adm-btn adm-btn-small adm-btn-ghost" onClick={() => onChange([...items, { body: '' }])}>
        + Add
      </button>
    </fieldset>
  );
}

function OutcomeList({ items, onChange }) {
  const update = (i, patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <fieldset className="adm-fieldset">
      <legend className="adm-label">Deliverables & outcomes</legend>
      {items.map((it, i) => (
        <div className="adm-outcome" key={i}>
          <select className="adm-input adm-input-small" value={it.kind} onChange={(e) => update(i, { kind: e.target.value })} aria-label="Type">
            <option value="deliverable">Deliverable</option>
            <option value="outcome">Outcome</option>
          </select>
          <input className="adm-input" value={it.title} maxLength={160} placeholder="Title" onChange={(e) => update(i, { title: e.target.value })} aria-label={`Title ${i + 1}`} />
          <button type="button" className="adm-iconbtn" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove">
            ×
          </button>
          <textarea className="adm-input adm-textarea adm-outcomebody" rows={2} value={it.body || ''} maxLength={1000} placeholder="Details (optional)" onChange={(e) => update(i, { body: e.target.value })} aria-label={`Details ${i + 1}`} />
        </div>
      ))}
      <button type="button" className="adm-btn adm-btn-small adm-btn-ghost" onClick={() => onChange([...items, { kind: 'deliverable', title: '', body: '' }])}>
        + Add
      </button>
    </fieldset>
  );
}

function Gallery({ project, onChange }) {
  const toast = useToast();
  const confirm = useConfirm();
  const inputRef = useRef(null);
  const [kind, setKind] = useState('gallery');
  const [busy, setBusy] = useState(false);
  const images = project.images;

  const upload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const bad = files.map((f) => validateFile(f)).find(Boolean);
    if (bad) {
      toast.error(bad);
      return;
    }
    setBusy(true);
    const added = [];
    try {
      for (const f of files) added.push(await addProjectImage(project.id, f, { kind }));
      toast.success(`${added.length} image${added.length > 1 ? 's' : ''} added.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      onChange([...images, ...added]);
      setBusy(false);
    }
  };

  const patch = async (img, fields) => {
    onChange(images.map((x) => (x.id === img.id ? { ...x, ...fields } : x)));
  };

  const persist = async (img) => {
    try {
      await updateRow('project_images', img.id, { kind: img.kind, caption: img.caption, alt: img.alt });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const move = async (i, d) => {
    const next = [...images];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    try {
      await reorderRows('project_images', next.map((x) => x.id));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const remove = async (img) => {
    if (!(await confirm({ title: 'Delete this image?', message: 'The file is removed from storage too.' }))) return;
    try {
      await deleteProjectImage(img);
      onChange(images.filter((x) => x.id !== img.id));
      toast.success('Image deleted.');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="adm-stack">
      <div className="adm-row">
        <label className="adm-inline">
          <span className="adm-small adm-muted">New images are</span>
          <select className="adm-input adm-input-small" value={kind} onChange={(e) => setKind(e.target.value)}>
            {IMAGE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <input ref={inputRef} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml" onChange={upload} />
        <button type="button" className="adm-btn adm-btn-small" onClick={() => inputRef.current?.click()} disabled={busy}>
          {busy ? 'Uploading…' : 'Upload images'}
        </button>
        <span className="adm-muted adm-small">Several at once is fine · up to 10 MB each</span>
      </div>
      {images.length === 0 && <p className="adm-muted">No images yet.</p>}
      <ul className="adm-gallery">
        {images.map((img, i) => (
          <li className="adm-galleryitem" key={img.id}>
            <div className="adm-mediathumb">
              <img src={mediaUrl(img.storage_path, img.url)} alt="" loading="lazy" />
            </div>
            <select className="adm-input adm-input-small" value={img.kind} onChange={(e) => patch(img, { kind: e.target.value })} onBlur={() => persist(img)} aria-label="Image type">
              {IMAGE_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
            <input className="adm-input adm-input-small" placeholder="Caption" maxLength={300} value={img.caption || ''} onChange={(e) => patch(img, { caption: e.target.value })} onBlur={() => persist(img)} aria-label="Caption" />
            <input className="adm-input adm-input-small" placeholder="Description for screen readers" maxLength={200} value={img.alt || ''} onChange={(e) => patch(img, { alt: e.target.value })} onBlur={() => persist(img)} aria-label="Alt text" />
            <div className="adm-row">
              <button type="button" className="adm-iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">
                ←
              </button>
              <button type="button" className="adm-iconbtn" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="Move later">
                →
              </button>
              <button type="button" className="adm-btn adm-btn-small adm-btn-dangerghost" onClick={() => remove(img)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── the editor ──────────────────────────────────────────────────────────────

export default function ProjectEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [project, setProject] = useState(null);
  const [categories, setCategories] = useState([]);
  const [tools, setTools] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [thumbBusy, setThumbBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [loadError, setLoadError] = useState('');
  const slugTouched = useRef(Boolean(id));

  const load = useCallback(async () => {
    try {
      const [cats, toolRows, row] = await Promise.all([listRows('categories'), listRows('tools'), id ? getProject(id) : Promise.resolve({ ...EMPTY })]);
      setCategories(cats);
      setTools(toolRows);
      if (!row) {
        setLoadError('This project doesn’t exist (it may have been deleted).');
        return;
      }
      setProject({ ...EMPTY, ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? EMPTY[k] ?? ''])) });
      setDirty(false);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    slugTouched.current = Boolean(id);
    setProject(null);
    load();
  }, [id, load]);

  // warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return undefined;
    const onLeave = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  if (loadError)
    return (
      <div className="adm-card adm-empty">
        <p className="adm-error">{loadError}</p>
        <Link className="adm-btn adm-btn-small" to="/admin/projects">
          Back to projects
        </Link>
      </div>
    );
  if (!project) return <Spinner />;

  const set = (patch) => {
    setProject((p) => {
      const next = { ...p, ...patch };
      if ('title' in patch && !slugTouched.current) next.slug = slugify(patch.title);
      return next;
    });
    if ('slug' in patch) slugTouched.current = true;
    setDirty(true);
  };
  const setTheme = (key, value) => set({ theme: { ...project.theme, [key]: value } });
  const toggleIn = (key, value) => set({ [key]: project[key].includes(value) ? project[key].filter((x) => x !== value) : [...project[key], value] });

  const flat = { ...project, ...Object.fromEntries(THEME_KEYS.map((t) => [`theme_${t.key}`, project.theme[t.key] || ''])) };

  const onSave = async (e) => {
    e?.preventDefault();
    const found = validate(flat, RULES);
    if (project.start_date && project.end_date && project.end_date < project.start_date) found.end_date = 'The end date is before the start date.';
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error('Some fields need a look — they’re marked in red.');
      return;
    }
    setSaving(true);
    try {
      const theme = Object.fromEntries(Object.entries(project.theme).filter(([, v]) => v));
      const newId = await saveProject({ ...project, theme });
      setDirty(false);
      toast.success(project.is_published ? 'Saved — it’s live on the site.' : 'Saved as a draft.');
      if (!project.id) navigate(`/admin/projects/${newId}`, { replace: true });
      else load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onThumb = async (file) => {
    setThumbBusy(true);
    try {
      const path = await setProjectThumbnail(project, file);
      setProject((p) => ({ ...p, thumbnail_path: path }));
      toast.success('Cover updated.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setThumbBusy(false);
    }
  };

  const onRemoveThumb = async () => {
    setThumbBusy(true);
    try {
      await clearProjectThumbnail(project);
      setProject((p) => ({ ...p, thumbnail_path: '', thumbnail_url: '' }));
      toast.success('Cover removed.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setThumbBusy(false);
    }
  };

  const onDelete = async () => {
    if (!(await confirm({ title: `Delete “${project.title}”?`, message: 'The project, its lists and all its uploaded images will be removed. This can’t be undone.' }))) return;
    try {
      await deleteProject(project.id);
      toast.success('Project deleted.');
      navigate('/admin/projects');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const text = (name, label, { area = false, rows = 4, hint, max } = {}) => (
    <div className={area ? 'adm-field adm-field-wide' : 'adm-field'}>
      <label className="adm-label" htmlFor={`pe-${name}`}>
        {label}
        {RULES.find((r) => r.name === name)?.required && <span aria-hidden="true"> *</span>}
      </label>
      {area ? (
        <textarea id={`pe-${name}`} className="adm-input adm-textarea" rows={rows} maxLength={max} value={project[name] ?? ''} onChange={(e) => set({ [name]: e.target.value })} aria-invalid={Boolean(errors[name])} />
      ) : (
        <input id={`pe-${name}`} className="adm-input" maxLength={max} value={project[name] ?? ''} onChange={(e) => set({ [name]: e.target.value })} aria-invalid={Boolean(errors[name])} />
      )}
      {hint && <span className="adm-muted adm-small">{hint}</span>}
      {errors[name] && <span className="adm-error adm-small">{errors[name]}</span>}
    </div>
  );

  return (
    <form className="adm-stack-lg" onSubmit={onSave} noValidate>
      <PageHead title={project.id ? project.title || 'Untitled project' : 'New project'} intro={project.id ? `/work/${project.slug}` : 'Fill in what you have — empty sections are simply left out on the site.'}>
        {project.id && (
          <a className="adm-btn adm-btn-ghost" href={`/work/${project.slug}`} target="_blank" rel="noreferrer">
            {project.is_published ? 'View on site ↗' : 'Preview draft ↗'}
          </a>
        )}
        <button type="submit" className="adm-btn" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </PageHead>

      {project.is_placeholder && (
        <div className="adm-card adm-notice">
          <strong>This is a sample project.</strong> Replace its text and images with your real work, then untick “Sample project” below.
        </div>
      )}

      <section className="adm-card adm-form">
        <h2 className="adm-subtitle">Visibility</h2>
        <div className="adm-row adm-row-wrap">
          <label className="adm-check">
            <input type="checkbox" checked={project.is_published} onChange={(e) => set({ is_published: e.target.checked })} />
            <span>Published (visible on the site)</span>
          </label>
          <label className="adm-check">
            <input type="checkbox" checked={project.is_featured} onChange={(e) => set({ is_featured: e.target.checked })} />
            <span>Featured on the home page</span>
          </label>
          <label className="adm-check">
            <input type="checkbox" checked={project.is_placeholder} onChange={(e) => set({ is_placeholder: e.target.checked })} />
            <span>Sample project (labelled as a sample)</span>
          </label>
        </div>
      </section>

      <section className="adm-card adm-form">
        <h2 className="adm-subtitle">Basics</h2>
        <div className="adm-grid">
          {text('title', 'Title', { max: 120 })}
          {text('slug', 'Slug', { max: 80, hint: 'The link: /work/your-slug' })}
          {text('summary', 'Summary', { max: 280, hint: 'One line, shown on cards and at the top of the case study.' })}
          {text('headline', 'Headline', { max: 160 })}
          {text('role', 'Your role', { max: 160 })}
          {text('client', 'Client', { max: 120 })}
          {text('project_type', 'Project type', { max: 80, hint: 'e.g. Mobile app, Website, Brand identity, Game' })}
          <div className="adm-field">
            <label className="adm-label" htmlFor="pe-start">
              Start date
            </label>
            <input id="pe-start" type="date" className="adm-input" value={project.start_date || ''} onChange={(e) => set({ start_date: e.target.value })} />
          </div>
          <div className="adm-field">
            <label className="adm-label" htmlFor="pe-end">
              End date
            </label>
            <input id="pe-end" type="date" className="adm-input" value={project.end_date || ''} onChange={(e) => set({ end_date: e.target.value })} />
            {errors.end_date && <span className="adm-error adm-small">{errors.end_date}</span>}
          </div>
        </div>
      </section>

      <section className="adm-card adm-form">
        <h2 className="adm-subtitle">The story</h2>
        <p className="adm-muted adm-small">The first sentence of each becomes the chapter title; new lines become paragraphs.</p>
        <div className="adm-grid">
          {text('description', 'Overview', { area: true, rows: 6, max: 10000 })}
          {text('problem', 'The problem / question', { area: true, rows: 4, max: 6000 })}
          {text('target_audience', 'Target audience', { area: true, rows: 3, max: 1000, hint: 'Who the project is for.' })}
          {text('process', 'Process', { area: true, rows: 6, max: 10000 })}
        </div>
        <TextList label="Objectives" items={project.objectives} onChange={(objectives) => set({ objectives })} placeholder="What the project set out to do" />
        <TextList label="Your contributions" items={project.contributions} onChange={(contributions) => set({ contributions })} placeholder="e.g. User research" />
        <OutcomeList items={project.outcomes} onChange={(outcomes) => set({ outcomes })} />
      </section>

      <section className="adm-card adm-form">
        <h2 className="adm-subtitle">Category & tools</h2>
        <div className="adm-field">
          <label className="adm-label" htmlFor="pe-category">
            Category
          </label>
          <select id="pe-category" className="adm-input" value={project.category_id || ''} onChange={(e) => set({ category_id: e.target.value })}>
            <option value="">Uncategorised</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {categories.length === 0 && (
            <Link className="adm-link adm-small" to="/admin/categories">
              Add categories first →
            </Link>
          )}
        </div>
        <fieldset className="adm-fieldset">
          <legend className="adm-label">Tools used</legend>
          <div className="adm-chips">
            {tools.map((t) => (
              <label className={project.tool_ids.includes(t.id) ? 'adm-chip adm-chip-on' : 'adm-chip'} key={t.id}>
                <input type="checkbox" checked={project.tool_ids.includes(t.id)} onChange={() => toggleIn('tool_ids', t.id)} />
                {t.name}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="adm-card adm-form">
        <h2 className="adm-subtitle">Images</h2>
        {!project.id ? (
          <p className="adm-muted">Save the project once to add a cover and gallery images.</p>
        ) : (
          <>
            <ImageField label="Cover / thumbnail" src={mediaUrl(project.thumbnail_path, project.thumbnail_url)} onFile={onThumb} onRemove={onRemoveThumb} busy={thumbBusy} hint="Portrait works best (about 4:5). JPG, PNG, WebP · up to 10 MB" />
            {text('thumbnail_alt', 'Cover description', { max: 200, hint: 'For screen readers — what the cover shows.' })}
            <h3 className="adm-label">Gallery — wireframes, screens, process</h3>
            <Gallery project={project} onChange={(images) => setProject((p) => ({ ...p, images }))} />
          </>
        )}
      </section>

      <section className="adm-card adm-form">
        <h2 className="adm-subtitle">Look & links</h2>
        <div className="adm-grid">
          {THEME_KEYS.map((t) => (
            <div className="adm-field" key={t.key}>
              <label className="adm-label" htmlFor={`pe-theme-${t.key}`}>
                {t.label}
              </label>
              <span className="adm-colorfield">
                <input type="color" value={/^#[0-9a-f]{6}$/i.test(project.theme[t.key] || '') ? project.theme[t.key] : t.fallback} onChange={(e) => setTheme(t.key, e.target.value)} aria-label={`${t.label} picker`} />
                <input id={`pe-theme-${t.key}`} className="adm-input" placeholder={t.fallback} value={project.theme[t.key] || ''} onChange={(e) => setTheme(t.key, e.target.value)} />
              </span>
              {errors[`theme_${t.key}`] && <span className="adm-error adm-small">{errors[`theme_${t.key}`]}</span>}
            </div>
          ))}
          <div className="adm-field">
            <label className="adm-label" htmlFor="pe-intro">
              Case-study opening
            </label>
            <select id="pe-intro" className="adm-input" value={project.intro_style} onChange={(e) => set({ intro_style: e.target.value })}>
              {INTROS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          {text('live_url', 'Live site', { max: 500, hint: 'https://…' })}
          {text('prototype_url', 'Prototype', { max: 500 })}
          {text('repo_url', 'Code', { max: 500 })}
        </div>
      </section>

      <div className="adm-savebar">
        {project.id && (
          <button type="button" className="adm-btn adm-btn-dangerghost" onClick={onDelete}>
            Delete project
          </button>
        )}
        <span className="adm-muted adm-small">{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
        <button type="submit" className="adm-btn" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
