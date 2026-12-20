import { useCallback, useEffect, useState } from 'react';
import PageHead from './PageHead.jsx';
import ImageField from './ImageField.jsx';
import { useToast } from './Toasts.jsx';
import { useConfirm } from './Confirm.jsx';
import { validate, slugify } from './validate.js';
import { listRows, insertRow, updateRow, deleteRow, reorderRows, uploadFile, removeFile } from '../../lib/api/admin.js';
import { errorMessage, mediaUrl } from '../../lib/supabase.js';
import AdminSpinner from './Spinner.jsx';

// One page that lists, adds, edits, reorders, toggles and deletes rows of a table.
//  fields  – [{ name, label, type: text|textarea|number|level|checkbox|select|color|slug|url|media, required, maxLength, options, hint, default }]
//  columns – [{ key, label, render? }]  shown in the list
//  image   – { path, url, folder, label }  optional upload, stored in Storage
//  toggle  – { name, on, off }  a quick switch in the list (e.g. published)
//  slugFrom – fill the slug from this field while the slug is untouched
//  select – columns to load (e.g. '*, projects(count)')   deleteMessage(row) – what the delete dialog explains
export default function CrudPage({ table, title, intro, singular, fields, columns, image, toggle, slugFrom, reorder = true, embedded = false, emptyText, select = '*', deleteMessage }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const [editing, setEditing] = useState(null); // null | 'new' | row
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [dropImage, setDropImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await listRows(table, { select }));
      setStatus('ready');
    } catch (err) {
      setStatus('error');
      toast.error(errorMessage(err));
    }
  }, [table, select, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const startNew = () => {
    const blank = {};
    fields.forEach((f) => {
      blank[f.name] = f.default ?? (f.type === 'checkbox' ? false : '');
    });
    setValues(blank);
    setEditing('new');
    setSlugTouched(false);
    resetImage();
  };

  const startEdit = (row) => {
    const v = {};
    fields.forEach((f) => {
      v[f.name] = row[f.name] ?? (f.type === 'checkbox' ? false : '');
    });
    setValues(v);
    setEditing(row);
    setSlugTouched(true);
    resetImage();
  };

  const resetImage = () => {
    setErrors({});
    setFile(null);
    setPreview(null);
    setDropImage(false);
  };

  const cancel = () => {
    setEditing(null);
    resetImage();
  };

  const set = (name, value) => {
    setValues((v) => {
      const next = { ...v, [name]: value };
      if (slugFrom && name === slugFrom && !slugTouched) next.slug = slugify(value);
      return next;
    });
    if (name === 'slug') setSlugTouched(true);
  };

  const onSave = async (e) => {
    e.preventDefault();
    const found = validate(values, fields);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    let uploaded = null;
    try {
      const row = {};
      fields.forEach((f) => {
        let v = values[f.name];
        if (f.type === 'number' || f.type === 'level') v = v === '' || v === null ? null : Number(v);
        if (f.type === 'select' && v === '') v = null;
        row[f.name] = v;
      });
      const old = editing === 'new' ? null : editing;
      if (image) {
        if (file) {
          uploaded = await uploadFile(image.folder, file);
          row[image.path] = uploaded;
          if (image.url) row[image.url] = null;
        } else if (dropImage) {
          row[image.path] = null;
          if (image.url) row[image.url] = null;
        }
      }
      if (old) await updateRow(table, old.id, row);
      else await insertRow(table, { ...row, sort_order: rows.length });

      // the old file is only removed once the record no longer points at it
      if (image && old?.[image.path] && (uploaded || dropImage)) await removeFile(old[image.path]).catch(() => {});
      toast.success(`${singular[0].toUpperCase()}${singular.slice(1)} saved.`);
      cancel();
      load();
    } catch (err) {
      if (uploaded) await removeFile(uploaded).catch(() => {});
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (row) => {
    const name = row[columns[0].key] || singular;
    const ok = await confirm({ title: `Delete “${name}”?`, message: deleteMessage ? deleteMessage(row) : 'This can’t be undone.' });
    if (!ok) return;
    try {
      await deleteRow(table, row.id);
      if (image && row[image.path]) await removeFile(row[image.path]).catch(() => {});
      toast.success(`Deleted “${name}”.`);
      if (editing && editing !== 'new' && editing.id === row.id) cancel();
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const move = async (index, dir) => {
    const next = [...rows];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setRows(next);
    try {
      await reorderRows(table, next.map((r) => r.id));
    } catch (err) {
      toast.error(errorMessage(err));
      load();
    }
  };

  const flip = async (row) => {
    try {
      await updateRow(table, row.id, { [toggle.name]: !row[toggle.name] });
      setRows((list) => list.map((r) => (r.id === row.id ? { ...r, [toggle.name]: !r[toggle.name] } : r)));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const currentImage = () => {
    if (!image) return null;
    if (preview) return preview;
    if (dropImage || editing === 'new' || !editing) return null;
    return mediaUrl(editing[image.path], image.url ? editing[image.url] : null);
  };

  const renderField = (f) => {
    const id = `${table}-${f.name}`;
    const err = errors[f.name];
    const common = { id, name: f.name, 'aria-invalid': Boolean(err), 'aria-describedby': err ? `${id}-err` : undefined };
    let input;
    if (f.type === 'textarea') {
      input = <textarea className="adm-input adm-textarea" rows={f.rows || 4} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} maxLength={f.maxLength} {...common} />;
    } else if (f.type === 'checkbox') {
      return (
        <label className="adm-check" key={f.name}>
          <input type="checkbox" checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} {...common} />
          <span>{f.label}</span>
        </label>
      );
    } else if (f.type === 'select') {
      input = (
        <select className="adm-input" value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} {...common}>
          {!f.required && <option value="">—</option>}
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    } else if (f.type === 'level') {
      input = (
        <select className="adm-input" value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} {...common}>
          <option value="">Hidden</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} / 5
            </option>
          ))}
        </select>
      );
    } else if (f.type === 'color') {
      input = (
        <span className="adm-colorfield">
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(values[f.name]) ? values[f.name] : '#000000'} onChange={(e) => set(f.name, e.target.value)} aria-label={`${f.label} picker`} />
          <input className="adm-input" value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} {...common} />
        </span>
      );
    } else {
      input = <input className="adm-input" type={f.type === 'number' ? 'number' : 'text'} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} maxLength={f.maxLength} {...common} />;
    }
    return (
      <div className={f.type === 'textarea' ? 'adm-field adm-field-wide' : 'adm-field'} key={f.name}>
        <label className="adm-label" htmlFor={id}>
          {f.label}
          {f.required && <span aria-hidden="true"> *</span>}
        </label>
        {input}
        {f.hint && <span className="adm-muted adm-small">{f.hint}</span>}
        {err && (
          <span className="adm-error adm-small" id={`${id}-err`}>
            {err}
          </span>
        )}
      </div>
    );
  };

  const Wrapper = embedded ? 'section' : 'div';

  return (
    <Wrapper className={embedded ? 'adm-card' : undefined}>
      {embedded ? (
        <div className="adm-cardhead">
          <h2 className="adm-subtitle">{title}</h2>
          {!editing && (
            <button type="button" className="adm-btn adm-btn-small" onClick={startNew}>
              Add {singular}
            </button>
          )}
        </div>
      ) : (
        <PageHead title={title} intro={intro}>
          {!editing && (
            <button type="button" className="adm-btn" onClick={startNew}>
              Add {singular}
            </button>
          )}
        </PageHead>
      )}

      {editing && (
        <form className="adm-card adm-form" onSubmit={onSave} noValidate>
          <h2 className="adm-subtitle">{editing === 'new' ? `New ${singular}` : `Edit ${singular}`}</h2>
          <div className="adm-grid">{fields.map(renderField)}</div>
          {image && (
            <ImageField
              label={image.label}
              src={currentImage()}
              square={image.square}
              onFile={(f) => {
                setFile(f);
                setPreview(URL.createObjectURL(f));
                setDropImage(false);
              }}
              onRemove={() => {
                setFile(null);
                setPreview(null);
                setDropImage(true);
              }}
              busy={saving}
            />
          )}
          <div className="adm-row">
            <button type="submit" className="adm-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button type="button" className="adm-btn adm-btn-ghost" onClick={cancel} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {status === 'loading' && <AdminSpinner />}
      {status === 'error' && (
        <div className="adm-card adm-empty">
          <p>Couldn’t load this list.</p>
          <button type="button" className="adm-btn adm-btn-small" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {status === 'ready' && rows.length === 0 && !editing && <div className="adm-card adm-empty">{emptyText || `No ${singular}s yet.`}</div>}

      {status === 'ready' && rows.length > 0 && (
        <div className="adm-tablewrap">
          <table className="adm-table">
            <thead>
              <tr>
                {image && <th scope="col" aria-label="Image" />}
                {columns.map((c) => (
                  <th scope="col" key={c.key}>
                    {c.label}
                  </th>
                ))}
                {toggle && <th scope="col">{toggle.label}</th>}
                <th scope="col" className="adm-th-actions">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.id}>
                  {image && (
                    <td className="adm-td-thumb">
                      {mediaUrl(row[image.path], image.url ? row[image.url] : null) ? <img src={mediaUrl(row[image.path], image.url ? row[image.url] : null)} alt="" /> : <span className="adm-thumbempty" />}
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key}>{c.render ? c.render(row) : row[c.key] ?? '—'}</td>
                  ))}
                  {toggle && (
                    <td>
                      <button type="button" className={row[toggle.name] ? 'adm-switch adm-switch-on' : 'adm-switch'} role="switch" aria-checked={Boolean(row[toggle.name])} onClick={() => flip(row)}>
                        <span className="adm-switchknob" />
                        <span className="sronly">{toggle.label}</span>
                      </button>
                    </td>
                  )}
                  <td className="adm-td-actions">
                    {reorder && (
                      <>
                        <button type="button" className="adm-iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                          ↑
                        </button>
                        <button type="button" className="adm-iconbtn" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down">
                          ↓
                        </button>
                      </>
                    )}
                    <button type="button" className="adm-btn adm-btn-small adm-btn-ghost" onClick={() => startEdit(row)}>
                      Edit
                    </button>
                    <button type="button" className="adm-btn adm-btn-small adm-btn-dangerghost" onClick={() => onDelete(row)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Wrapper>
  );
}
