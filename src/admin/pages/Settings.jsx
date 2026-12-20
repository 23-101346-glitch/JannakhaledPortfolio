import { useEffect, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import Spinner from '../components/Spinner.jsx';
import { useToast } from '../components/Toasts.jsx';
import { listSettings, saveSetting } from '../../lib/api/admin.js';
import { errorMessage } from '../../lib/supabase.js';

const KNOWN = [
  { key: 'site_title', label: 'Site title', type: 'text', hint: 'Browser tab and search results.' },
  { key: 'meta_description', label: 'Description for search engines', type: 'textarea' },
  { key: 'contact_email', label: 'Fallback contact email', type: 'text', hint: 'Used if the profile has no email.' },
  { key: 'mark_placeholders', label: 'Label sample projects as “Sample project” on the site', type: 'bool' },
  { key: 'show_services', label: 'Show the services section on About', type: 'bool' },
  { key: 'show_testimonials', label: 'Show testimonials on About (when any are published)', type: 'bool' },
];

export default function Settings() {
  const toast = useToast();
  const [values, setValues] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listSettings()
      .then((rows) => {
        const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
        setValues(Object.fromEntries(KNOWN.map((k) => [k.key, map[k.key] ?? (k.type === 'bool' ? true : '')])));
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, [toast]);

  const onSave = async (e) => {
    e.preventDefault();
    if (values.contact_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.contact_email)) {
      toast.error('The contact email doesn’t look right.');
      return;
    }
    setSaving(true);
    try {
      for (const k of KNOWN) {
        const v = k.type === 'bool' ? Boolean(values[k.key]) : String(values[k.key] ?? '').trim().slice(0, 500);
        await saveSetting(k.key, v, true);
      }
      toast.success('Settings saved.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!values) return <Spinner />;

  return (
    <div className="adm-stack-lg">
      <PageHead title="Settings" intro="Site-wide switches. Everything here is public (visitors’ browsers read it)." />
      <form className="adm-card adm-form" onSubmit={onSave}>
        {KNOWN.map((k) =>
          k.type === 'bool' ? (
            <label className="adm-check" key={k.key}>
              <input type="checkbox" checked={Boolean(values[k.key])} onChange={(e) => setValues((v) => ({ ...v, [k.key]: e.target.checked }))} />
              <span>{k.label}</span>
            </label>
          ) : (
            <div className="adm-field" key={k.key}>
              <label className="adm-label" htmlFor={`set-${k.key}`}>
                {k.label}
              </label>
              {k.type === 'textarea' ? (
                <textarea id={`set-${k.key}`} className="adm-input adm-textarea" rows={3} maxLength={500} value={values[k.key]} onChange={(e) => setValues((v) => ({ ...v, [k.key]: e.target.value }))} />
              ) : (
                <input id={`set-${k.key}`} className="adm-input" maxLength={200} value={values[k.key]} onChange={(e) => setValues((v) => ({ ...v, [k.key]: e.target.value }))} />
              )}
              {k.hint && <span className="adm-muted adm-small">{k.hint}</span>}
            </div>
          )
        )}
        <div className="adm-row">
          <button type="submit" className="adm-btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
