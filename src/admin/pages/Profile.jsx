import { useEffect, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import ImageField from '../components/ImageField.jsx';
import CrudPage from '../components/CrudPage.jsx';
import Spinner from '../components/Spinner.jsx';
import { useToast } from '../components/Toasts.jsx';
import { validate } from '../components/validate.js';
import { listRows, updateRow, uploadFile, removeFile } from '../../lib/api/admin.js';
import { errorMessage, mediaUrl } from '../../lib/supabase.js';

const FIELDS = [
  { name: 'full_name', label: 'Name', required: true, maxLength: 80 },
  { name: 'role_title', label: 'Role', maxLength: 120, hint: 'Shown in the menu and footer.' },
  { name: 'headline', label: 'Headline', maxLength: 240, hint: 'The line under your name on the About page.' },
  { name: 'email', label: 'Contact email', type: 'email', maxLength: 200, hint: 'Shown on Contact, in the menu and footer.' },
  { name: 'location', label: 'Location', maxLength: 120 },
  { name: 'availability', label: 'Availability', maxLength: 160, hint: 'e.g. “Open to internships from June”.' },
  { name: 'resume_url', label: 'CV link', type: 'media', maxLength: 500 },
  { name: 'short_bio', label: 'Short bio', type: 'textarea', maxLength: 600, rows: 3 },
  { name: 'bio', label: 'About text', type: 'textarea', maxLength: 6000, rows: 8, hint: 'One paragraph per line. The first paragraph is set big on the About page.' },
];

export default function Profile() {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    listRows('profile', { order: 'id' })
      .then(([row]) => {
        setProfile(row);
        setValues(Object.fromEntries(FIELDS.map((f) => [f.name, row?.[f.name] ?? ''])));
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, [toast]);

  const onSave = async (e) => {
    e.preventDefault();
    const found = validate(values, FIELDS);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      setProfile(await updateRow('profile', 1, values));
      toast.success('Profile saved.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onAvatar = async (file) => {
    setUploading(true);
    let path = null;
    try {
      path = await uploadFile('profile', file);
      const next = await updateRow('profile', 1, { avatar_path: path, avatar_url: null });
      if (profile.avatar_path) await removeFile(profile.avatar_path).catch(() => {});
      setProfile(next);
      toast.success('Photo updated.');
    } catch (err) {
      if (path) await removeFile(path).catch(() => {});
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const onRemoveAvatar = async () => {
    setUploading(true);
    try {
      const next = await updateRow('profile', 1, { avatar_path: null, avatar_url: null });
      if (profile.avatar_path) await removeFile(profile.avatar_path).catch(() => {});
      setProfile(next);
      toast.success('Photo removed.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  if (!profile) return <Spinner />;

  return (
    <div className="adm-stack-lg">
      <PageHead title="Profile & links" intro="Everything the site says about you: the About page, contact details and your profile links." />

      <form className="adm-card adm-form" onSubmit={onSave} noValidate>
        <ImageField label="Portrait (About page)" src={mediaUrl(profile.avatar_path, profile.avatar_url)} onFile={onAvatar} onRemove={onRemoveAvatar} busy={uploading} />
        <div className="adm-grid">
          {FIELDS.map((f) => (
            <div className={f.type === 'textarea' ? 'adm-field adm-field-wide' : 'adm-field'} key={f.name}>
              <label className="adm-label" htmlFor={`profile-${f.name}`}>
                {f.label}
                {f.required && <span aria-hidden="true"> *</span>}
              </label>
              {f.type === 'textarea' ? (
                <textarea id={`profile-${f.name}`} className="adm-input adm-textarea" rows={f.rows} maxLength={f.maxLength} value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
              ) : (
                <input id={`profile-${f.name}`} className="adm-input" maxLength={f.maxLength} value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
              )}
              {f.hint && <span className="adm-muted adm-small">{f.hint}</span>}
              {errors[f.name] && <span className="adm-error adm-small">{errors[f.name]}</span>}
            </div>
          ))}
        </div>
        <div className="adm-row">
          <button type="submit" className="adm-btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>

      <CrudPage
        embedded
        table="social_links"
        title="Profile links"
        singular="link"
        toggle={{ name: 'is_visible', label: 'Visible' }}
        fields={[
          { name: 'label', label: 'Label', required: true, maxLength: 40, hint: 'e.g. Behance' },
          { name: 'url', label: 'Link', type: 'url', required: true, maxLength: 500 },
          { name: 'is_visible', label: 'Show on the site', type: 'checkbox', default: true },
        ]}
        columns={[
          { key: 'label', label: 'Label' },
          { key: 'url', label: 'Link', render: (r) => <a className="adm-link adm-clip" href={r.url} target="_blank" rel="noreferrer">{r.url}</a> },
        ]}
      />
    </div>
  );
}
