import { useState } from 'react';

// Original placeholder glyphs (not brand marks). Swap in official logos via `logo` in data/tools.js.
const ICONS = {
  design: (
    <>
      <path d="M8 4v16M16 4v16M4 8h16M4 16h16" />
      <path d="M13.5 12.5l6 2.2-2.6 1-1 2.6z" fill="currentColor" stroke="none" />
    </>
  ),
  code: <path d="M9 7l-5 5 5 5M15 7l5 5-5 5M13.5 4.5l-3 15" />,
  '3d': (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>
  ),
  vector: (
    <>
      <path d="M4 18C8 6 16 6 20 18" />
      <rect x="2.5" y="16.5" width="3" height="3" rx="0.5" />
      <rect x="18.5" y="16.5" width="3" height="3" rx="0.5" />
      <path d="M12 9V4M8 4h8" />
      <circle cx="12" cy="9" r="1.4" fill="currentColor" />
    </>
  ),
  markup: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v4h4M10.5 12l-2 2 2 2M14 12l2 2-2 2" />
    </>
  ),
  style: (
    <>
      <path d="M19 4c-4 2-8 6-10 10l1.6 1.6c4-2 8-6 10-10z" />
      <path d="M8.2 14.6C6 14.8 5 16.4 5 18.4c0 .7-.4 1.2-1 1.6 3.2.6 6-.6 6.4-3.6z" />
    </>
  ),
  script: (
    <>
      <path d="M9 4c-2 0-3 1-3 3v2.5c0 1-.8 2-2 2.5 1.2.5 2 1.5 2 2.5V17c0 2 1 3 3 3" />
      <path d="M15 4c2 0 3 1 3 3v2.5c0 1 .8 2 2 2.5-1.2.5-2 1.5-2 2.5V17c0 2-1 3-3 3" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
    </>
  ),
  components: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="2" />
      <rect x="13" y="4" width="7" height="7" rx="3.5" />
      <rect x="4" y="13" width="7" height="7" rx="3.5" />
      <rect x="13" y="13" width="7" height="7" rx="2" />
    </>
  ),
};

// Shows the official logo from /public/tools when it's there; falls back to the placeholder glyph.
export default function ToolIcon({ tool, className }) {
  const [failed, setFailed] = useState(false);
  if (tool.logo && !failed) {
    return <img className={className} src={tool.logo} alt="" draggable="false" onError={() => setFailed(true)} />;
  }
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[tool.icon] || ICONS.code}
    </svg>
  );
}
