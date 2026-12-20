import { useCallback, useRef } from 'react';
import ProjectThumb from './ProjectThumb.jsx';
import './WorkFolder.css';

// where the first four project covers peek out of the folder
const SLOTS = [
  { left: '5%', top: '7%', rot: -10 },
  { left: '24%', top: '-3%', rot: -3 },
  { left: '44%', top: '2%', rot: 5 },
  { left: '62%', top: '11%', rot: 12 },
];

// extra artwork rests deeper in the pocket, fully behind the frosted front
const DEEP_SLOTS = [
  { left: '9%', top: '40%', rot: -4 },
  { left: '27%', top: '44%', rot: 3 },
  { left: '47%', top: '41%', rot: -2 },
  { left: '64%', top: '44%', rot: 5 },
  { left: '17%', top: '43%', rot: 6 },
  { left: '37%', top: '40%', rot: -5 },
  { left: '56%', top: '44%', rot: 4 },
  { left: '3%', top: '44%', rot: -2 },
];

// order along the tape: project covers spread through the artwork
const tapeOrder = (deepCount, projectCount) => {
  const total = deepCount + projectCount;
  const projectAt = Array.from({ length: projectCount }, (_, i) => Math.round(((i + 0.5) * total) / projectCount));
  const order = { deep: [], project: [] };
  let d = 0;
  let pIdx = 0;
  for (let k = 0; k < total; k += 1) {
    if (pIdx < projectCount && (k === projectAt[pIdx] || d >= deepCount)) order.project[pIdx++] = k;
    else order.deep[d++] = k;
  }
  return order;
};

// shapes in a 500 × 400 box, stretched with the folder
const BACK_PATH =
  'M24 72 Q0 72 0 96 V372 Q0 400 28 400 H472 Q500 400 500 372 V66 Q500 40 474 40 H352 Q334 40 324 54 L318 62 Q311 72 296 72 Z';
const FRONT_PATH =
  'M0 148 Q0 122 26 122 H168 Q188 122 199 138 L212 156 Q223 170 244 170 H474 Q500 170 500 196 V368 Q500 400 468 400 H32 Q0 400 0 368 Z';
const toMask = (d) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 400' preserveAspectRatio='none'><path d='${d}'/></svg>`
  )}")`;
const BACK_MASK = toMask(BACK_PATH);
const FRONT_MASK = toMask(FRONT_PATH);

export default function WorkFolder({ projects, extras = [], onOpen, rootRef, still }) {
  const bodyRef = useRef(null);
  const peek = projects.slice(0, SLOTS.length);
  const deep = extras.slice(0, DEEP_SLOTS.length);
  const order = tapeOrder(deep.length, peek.length);

  // gentle 3D tilt toward the pointer
  const onPointerMove = useCallback(
    (e) => {
      if (still || e.pointerType === 'touch') return;
      const r = e.currentTarget.getBoundingClientRect();
      const fx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const fy = ((e.clientY - r.top) / r.height - 0.5) * 2;
      bodyRef.current.style.setProperty('--fx', fx.toFixed(3));
      bodyRef.current.style.setProperty('--fy', fy.toFixed(3));
    },
    [still]
  );

  const onPointerLeave = useCallback(() => {
    bodyRef.current.style.setProperty('--fx', '0');
    bodyRef.current.style.setProperty('--fy', '0');
  }, []);

  return (
    <button
      type="button"
      className={still ? 'workfolder workfolder-still' : 'workfolder'}
      ref={rootRef}
      onClick={onOpen}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      aria-expanded="false"
      aria-controls="workcarousel"
      aria-label={`Open my work: ${projects.length} projects`}
    >
      <span className="workfolder-float">
        <span className="workfolder-body" ref={bodyRef}>
          {/* frosted back sheet */}
          <span className="workfolder-back" style={{ WebkitMaskImage: BACK_MASK, maskImage: BACK_MASK }} aria-hidden="true">
            <span className="workfolder-fog" />
          </span>
          <svg className="workfolder-edge workfolder-edge-back" viewBox="0 0 500 400" preserveAspectRatio="none" aria-hidden="true">
            <path className="workfolder-edgeshade" d={BACK_PATH} fill="none" vectorEffect="non-scaling-stroke" />
            <path className="workfolder-edgelight" d={BACK_PATH} fill="none" vectorEffect="non-scaling-stroke" />
          </svg>

          {/* .workfolder-flight is what the scroll sequence moves; data-order is its place on the arc */}
          <span className="workfolder-thumbs" aria-hidden="true">
            {/* the film strip the frames ride on while they travel (drawn by the scroll sequence in Work.jsx) */}
            <svg className="workfolder-filmstrip">
              <path className="workfolder-filmband" d="" />
              <path className="workfolder-filmsheen" d="" />
              <path className="workfolder-filmholes" d="" />
              <path className="workfolder-filmholes" d="" />
            </svg>
            {deep.map((piece, j) => (
              <span
                className="workfolder-flight workfolder-flight-deep"
                key={piece.id}
                data-order={order.deep[j]}
                style={{ left: DEEP_SLOTS[j].left, top: DEEP_SLOTS[j].top, '--rot': `${DEEP_SLOTS[j].rot}deg`, '--i': j }}
              >
                <span className="workfolder-thumb">
                  <img className="workfolder-art" src={piece.image} alt="" draggable="false" />
                </span>
              </span>
            ))}
            {peek.map((project, i) => (
              <span
                className="workfolder-flight"
                key={project.id}
                data-order={order.project[i]}
                style={{ left: SLOTS[i].left, top: SLOTS[i].top, '--rot': `${SLOTS[i].rot}deg`, '--i': i }}
              >
                <span className="workfolder-thumb">
                  <ProjectThumb project={project} size="s" />
                </span>
              </span>
            ))}
          </span>

          {/* foggy glass pocket — blurs the covers behind it */}
          <span className="workfolder-front" style={{ WebkitMaskImage: FRONT_MASK, maskImage: FRONT_MASK }}>
            <span className="workfolder-fog" aria-hidden="true" />
            <span className="workfolder-label">
              <span className="workfolder-kicker">Projects · {String(projects.length).padStart(2, '0')}</span>
              <span className="workfolder-title">MY WORK</span>
            </span>
            <span className="workfolder-cta">
              Click to explore my work
              <svg className="workfolder-arrow" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </span>

          <svg className="workfolder-edge workfolder-edge-front" viewBox="0 0 500 400" preserveAspectRatio="none" aria-hidden="true">
            <path className="workfolder-edgeshade" d={FRONT_PATH} fill="none" vectorEffect="non-scaling-stroke" />
            <path className="workfolder-edgelight" d={FRONT_PATH} fill="none" vectorEffect="non-scaling-stroke" />
          </svg>
        </span>
      </span>
      <span className="workfolder-shadow" aria-hidden="true" />
    </button>
  );
}
