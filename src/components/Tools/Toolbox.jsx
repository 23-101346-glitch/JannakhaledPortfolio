// A red steel toolbox drawn in two layers so the tools can sit *inside* it:
//  back  – the dark interior and the lid (behind the tools)
//  front – the body panel, latches and label (in front of tools that are still inside)
export function ToolboxBack({ open }) {
  return (
    <svg className={open ? 'toolbox-svg toolbox-back toolbox-open' : 'toolbox-svg toolbox-back'} viewBox="0 0 400 260" aria-hidden="true">
      <defs>
        <linearGradient id="tb-inner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a0b0a" />
          <stop offset="1" stopColor="#3a1512" />
        </linearGradient>
        <linearGradient id="tb-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2463b" />
          <stop offset="0.55" stopColor="#c1251c" />
          <stop offset="1" stopColor="#8e1610" />
        </linearGradient>
      </defs>
      {/* the opening you see once the lid is up */}
      <rect x="22" y="78" width="356" height="40" rx="6" fill="url(#tb-inner)" />
      {/* lid — hinged at its back-right corner */}
      <g className="toolbox-lid">
        <path d="M30 40 Q30 28 42 28 H358 Q370 28 370 40 V84 H30 Z" fill="url(#tb-lid)" />
        <rect x="30" y="76" width="340" height="8" fill="#7a120d" />
        <rect x="40" y="34" width="320" height="5" rx="2.5" fill="#ffffff" opacity="0.22" />
        {/* carry handle */}
        <path d="M150 28 V12 Q150 4 158 4 H242 Q250 4 250 12 V28" fill="none" stroke="#2a2826" strokeWidth="9" strokeLinecap="round" />
        <path d="M156 12 H244" stroke="#4a4744" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function ToolboxFront({ label }) {
  return (
    <svg className="toolbox-svg toolbox-front" viewBox="0 0 400 260" aria-hidden="true">
      <defs>
        <linearGradient id="tb-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9362b" />
          <stop offset="0.5" stopColor="#b8221a" />
          <stop offset="1" stopColor="#7f130e" />
        </linearGradient>
        <linearGradient id="tb-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3f1ec" />
          <stop offset="0.5" stopColor="#b9b6af" />
          <stop offset="1" stopColor="#7d7a74" />
        </linearGradient>
      </defs>
      {/* body */}
      <path d="M18 92 Q18 84 26 84 H374 Q382 84 382 92 V244 Q382 256 370 256 H30 Q18 256 18 244 Z" fill="url(#tb-body)" />
      {/* rolled rim + pressed ribs */}
      <rect x="18" y="84" width="364" height="12" rx="4" fill="#e85a4e" />
      <rect x="18" y="94" width="364" height="3" fill="#86150f" opacity="0.6" />
      <rect x="34" y="200" width="332" height="5" rx="2.5" fill="#86150f" opacity="0.45" />
      <rect x="34" y="214" width="332" height="5" rx="2.5" fill="#86150f" opacity="0.35" />
      <rect x="30" y="102" width="340" height="4" rx="2" fill="#ffffff" opacity="0.18" />
      {/* latches */}
      {[58, 312].map((x) => (
        <g key={x}>
          <rect x={x} y="88" width="30" height="40" rx="5" fill="url(#tb-steel)" />
          <rect x={x + 9} y="112" width="12" height="9" rx="2" fill="#5e5b56" />
        </g>
      ))}
      {/* label plate */}
      <rect x="128" y="132" width="144" height="46" rx="6" fill="#f4efe4" />
      <rect x="128" y="132" width="144" height="46" rx="6" fill="none" stroke="#7f130e" strokeWidth="2" />
      <text x="200" y="152" textAnchor="middle" className="toolbox-labelsmall">
        THE TOOLBOX
      </text>
      <text x="200" y="170" textAnchor="middle" className="toolbox-labelbig">
        {label}
      </text>
      {/* feet */}
      <rect x="40" y="252" width="40" height="8" rx="3" fill="#2a2826" />
      <rect x="320" y="252" width="40" height="8" rx="3" fill="#2a2826" />
    </svg>
  );
}
