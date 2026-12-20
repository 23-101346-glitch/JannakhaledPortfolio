import { useId, useRef, useState } from 'react';
import { validateFile } from '../../lib/api/admin.js';

// Preview + choose/replace/remove. Validates type and size before anything is uploaded.
export default function ImageField({ label, src, onFile, onRemove, busy = false, hint, square = false }) {
  const id = useId();
  const inputRef = useRef(null);
  const [error, setError] = useState('');

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = validateFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    onFile(file);
  };

  return (
    <div className="adm-field">
      <span className="adm-label" id={`${id}-label`}>
        {label}
      </span>
      <div className="adm-imagefield">
        <div className={square ? 'adm-imagebox adm-imagebox-square' : 'adm-imagebox'}>
          {src ? <img src={src} alt="" /> : <span className="adm-muted adm-small">No image</span>}
        </div>
        <div className="adm-stack">
          <input ref={inputRef} id={id} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml" onChange={pick} hidden aria-labelledby={`${id}-label`} />
          <button type="button" className="adm-btn adm-btn-small" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? 'Uploading…' : src ? 'Replace' : 'Upload'}
          </button>
          {src && onRemove && (
            <button type="button" className="adm-btn adm-btn-small adm-btn-ghost" onClick={onRemove} disabled={busy}>
              Remove
            </button>
          )}
          <span className="adm-muted adm-small">{hint || 'JPG, PNG, WebP, GIF, AVIF or SVG · up to 10 MB'}</span>
          {error && (
            <span className="adm-error adm-small" role="alert">
              {error}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
