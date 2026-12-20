// Draws the hero type that sits on the glass pane, on a TRANSPARENT canvas.
// The shader composites it over the moving line drawing, so there is no
// background here at all — only ink.

const DISPLAY = '"Bricolage Grotesque", "Inter Tight", system-ui, sans-serif';
const TEXT = '"Inter Tight", system-ui, sans-serif';
const INK = '#0b0b0b';

// shared with the DOM minimal hero so both modes line up
export function heroTypeLayout(w, h) {
  const small = w < 720;
  const pad = small ? 20 : 36;
  return { small, pad };
}

function setDisplayFont(ctx, size) {
  ctx.font = `800 ${size}px ${DISPLAY}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.05}px`;
}

export default function drawHeroArt(ctx, width, height, dpr) {
  const w = width / dpr;
  const h = height / dpr;
  const { small, pad } = heroTypeLayout(w, h);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;

  // ── WEB / DESIGNER, fitted to the width ──
  let size = small ? w * 0.24 : w * 0.2;
  setDisplayFont(ctx, size);
  const fit = (w - pad * 1.2) / ctx.measureText('DESIGNER').width;
  size *= Math.min(fit, 1.4);
  setDisplayFont(ctx, size);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const x = pad * 0.6;
  const baseB = h - (small ? h * 0.13 : h * 0.06);
  const baseA = baseB - size * 0.84;
  ctx.fillText('DESIGNER', x, baseB);
  ctx.fillText('WEB', x, baseA);
  const webW = ctx.measureText('WEB').width;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // ── a few quiet lines of copy ──
  const fs = small ? 12 : 13;
  const lh = fs * 1.45;
  ctx.font = `500 ${fs}px ${TEXT}`;
  ctx.textBaseline = 'top';

  // beside "WEB"
  const metaX = small ? pad : x + webW + size * 0.18;
  const metaY = small ? baseA - size * 0.72 - lh * 3.6 : baseA - size * 0.62;
  ['Janna', 'Interactive & web designer', 'UX/UI · Web · Play'].forEach((line, i) => {
    ctx.font = `${i === 0 ? 600 : 500} ${fs}px ${TEXT}`;
    ctx.fillText(line, metaX, metaY + i * lh);
  });

  // top right: how to use it
  ctx.font = `500 ${fs}px ${TEXT}`;
  ctx.textAlign = 'right';
  const topY = small ? h * 0.12 : h * 0.16;
  const hint = matchMedia('(hover: none)').matches ? 'Touch to clear the water' : 'Move to clear the water';
  ctx.fillText('Portfolio ©2026', w - pad, topY);
  ctx.fillText(hint, w - pad, topY + lh);

  // scroll cue, right side above the type
  if (!small) {
    ctx.fillText('Scroll ↓', w - pad, baseA - size * 0.62);
  }
}
