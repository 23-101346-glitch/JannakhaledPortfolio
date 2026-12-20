import './HeroMarquee.css';

// the line the hero runs on, also the tunnel's last word
export const TAGLINE = 'I don’t just design websites. I create experiences that stick.';

const LINES = [
  { text: 'I DON’T JUST DESIGN WEBSITES.', className: 'heromarquee-line heromarquee-line-red' },
  { text: 'I CREATE EXPERIENCES THAT STICK.', className: 'heromarquee-line heromarquee-line-ivory' },
];

// Each track holds the phrase 4×; it slides by exactly half its width
// (2 copies) and loops, so the seam is never visible.
const COPIES = 4;

export default function HeroMarquee() {
  return (
    <div className="heromarquee">
      <p className="sronly">{TAGLINE}</p>

      {LINES.map((line) => (
        <div className={line.className} key={line.text} aria-hidden="true">
          <div className="heromarquee-track">
            {Array.from({ length: COPIES }, (_, i) => (
              <span className="heromarquee-phrase" key={i}>
                {line.text}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
