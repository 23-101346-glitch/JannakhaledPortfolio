// Bold placeholder graphics drawn inside each project's color panel.
export default function WorkGlyph({ type, accent }) {
  if (type === 'keyhole') {
    return (
      <svg className="workglyph" viewBox="0 0 200 160" aria-hidden="true">
        <circle cx="100" cy="62" r="34" fill={accent} />
        <path d="M84 84 L74 138 Q100 146 126 138 L116 84 Z" fill={accent} />
        <circle cx="112" cy="54" r="9" fill="#fff" />
      </svg>
    );
  }

  if (type === 'door') {
    return (
      <svg className="workglyph" viewBox="0 0 200 160" aria-hidden="true">
        <path d="M62 150 L62 46 Q100 6 138 46 L138 150 Z" fill="none" stroke="#f2f2ee" strokeWidth="7" />
        <path d="M78 150 L78 54 Q100 30 122 54 L122 150 Z" fill={accent} />
        <circle cx="112" cy="102" r="5" fill="#171717" />
        <ellipse cx="100" cy="150" rx="64" ry="5" fill={accent} opacity="0.35" />
      </svg>
    );
  }

  if (type === 'arrows') {
    return (
      <svg className="workglyph" viewBox="0 0 200 160" aria-hidden="true">
        <path d="M28 52 H126 L106 30 M126 52 L106 74" fill="none" stroke={accent} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M172 108 H74 L94 86 M74 108 L94 130" fill="none" stroke={accent} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="160" cy="44" r="12" fill={accent} />
      </svg>
    );
  }

  return (
    <svg className="workglyph" viewBox="0 0 200 160" aria-hidden="true">
      <path
        d="M30 112 C 30 40, 82 40, 82 86 S 130 136, 132 78 S 176 26, 176 70"
        fill="none"
        stroke={accent}
        strokeWidth="18"
        strokeLinecap="round"
      />
      <circle cx="44" cy="40" r="10" fill={accent} />
    </svg>
  );
}
