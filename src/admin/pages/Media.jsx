import { useCallback, useEffect, useRef, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import Spinner from '../components/Spinner.jsx';
import { useToast } from '../components/Toasts.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import { listFiles, removeFile, uploadFile, validateFile } from '../../lib/api/admin.js';
import { errorMessage, mediaUrl } from '../../lib/supabase.js';

// project images are managed inside each project; these are the shared folders
const TABS = [
  { folder: 'media', label: 'General media', upload: true },
  { folder: 'profile', label: 'Profile' },
  { folder: 'tools', label: 'Tool logos' },
  { folder: 'testimonials', label: 'Testimonial photos' },
];

export default function Media() {
  const toast = useToast();
  const confirm = useConfirm();
  const inputRef = useRef(null);
  const [tab, setTab] = useState(TABS[0]);
  const [files, setFiles] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setFiles(null);
    listFiles(tab.folder)
      .then(setFiles)
      .catch((err) => {
        toast.error(errorMessage(err));
        setFiles([]);
      });
  }, [tab, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const onUpload = async (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    const bad = picked.map(validateFile).find(Boolean);
    if (bad) {
      toast.error(bad);
      return;
    }
    setBusy(true);
    try {
      for (const f of picked) await uploadFile(tab.folder, f);
      toast.success(`${picked.length} file${picked.length > 1 ? 's' : ''} uploaded.`);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied.');
    } catch {
      toast.error('Couldn’t copy — select the link and copy it by hand.');
    }
  };

  const remove = async (file) => {
    const ok = await confirm({ title: `Delete ${file.name}?`, message: 'If something on the site still uses this file, its image will disappear.' });
    if (!ok) return;
    try {
      await removeFile(file.path);
      setFiles((list) => list.filter((f) => f.path !== file.path));
      toast.success('File deleted.');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="adm-stack-lg">
      <PageHead title="Media library" intro="Files in Supabase Storage. Project thumbnails and galleries live with each project (Projects → edit).">
        {tab.upload && (
          <>
            <input ref={inputRef} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml" onChange={onUpload} />
            <button type="button" className="adm-btn" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? 'Uploading…' : 'Upload images'}
            </button>
          </>
        )}
      </PageHead>

      <div className="adm-tabs" role="group" aria-label="Folder">
        {TABS.map((t) => (
          <button type="button" key={t.folder} className={t === tab ? 'adm-tab adm-tab-on' : 'adm-tab'} aria-pressed={t === tab} onClick={() => setTab(t)}>
            {t.label}
          </button>
        ))}
      </div>

      {!files && <Spinner />}
      {files && files.length === 0 && <div className="adm-card adm-empty">This folder is empty.</div>}
      {files && files.length > 0 && (
        <ul className="adm-mediagrid">
          {files.map((f) => {
            const url = mediaUrl(f.path);
            return (
              <li className="adm-mediaitem" key={f.path}>
                <div className="adm-mediathumb">
                  <img src={url} alt="" loading="lazy" />
                </div>
                <p className="adm-small adm-clip" title={f.name}>
                  {f.name}
                </p>
                <p className="adm-small adm-muted">{f.metadata?.size ? `${Math.round(f.metadata.size / 1024)} KB` : ''}</p>
                <div className="adm-row">
                  <button type="button" className="adm-btn adm-btn-small adm-btn-ghost" onClick={() => copy(url)}>
                    Copy link
                  </button>
                  <button type="button" className="adm-btn adm-btn-small adm-btn-dangerghost" onClick={() => remove(f)}>
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
