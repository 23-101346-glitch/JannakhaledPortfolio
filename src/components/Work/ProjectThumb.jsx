import WorkGlyph from './WorkGlyph.jsx';
import './ProjectThumb.css';

// A project's cover: its real image when `project.image` is set,
// otherwise the generated placeholder from its colors + glyph.
// Uses spans only so it can sit inside a <button>.
export default function ProjectThumb({ project, size = 'm' }) {
  const { image, colors, glyph, letter, title } = project;

  return (
    <span
      className={`projthumb projthumb-${size}`}
      style={{
        '--pt-soft': colors.soft,
        '--pt-accent': colors.accent,
        '--pt-stripe': colors.stripe,
      }}
    >
      {image ? (
        <img className="projthumb-img" src={image} alt={`${title} cover`} loading="lazy" draggable="false" data-expand="" />
      ) : (
        <>
          <span className="projthumb-letter" aria-hidden="true">
            {letter}
          </span>
          <span className="projthumb-glyph" aria-hidden="true">
            <WorkGlyph type={glyph} accent={colors.accent} />
          </span>
          <span className="projthumb-stripes" aria-hidden="true" />
        </>
      )}
    </span>
  );
}
