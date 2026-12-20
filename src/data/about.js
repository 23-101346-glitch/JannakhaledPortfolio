import { art } from './artworks.js';

// The words about you. Edit freely — every section reads from here.

// Home "Hello" statement. Strings are words; { image } drops a little picture between them;
// { word, mark: true } gets the red hand-drawn underline.
export const statement = [
  'Hi,',
  'I’m',
  'Janna',
  { image: art.vessel },
  '—',
  'a',
  'UX/UI',
  'designer',
  'who',
  'also',
  { word: 'builds', mark: true },
  'what',
  'she',
  'designs.',
  'Interfaces',
  { image: art.twist },
  'with',
  'motion,',
  'sound',
  'and',
  'a',
  'bit',
  'of',
  'drama,',
  'coded',
  'in',
  'React',
  { image: art.cubes },
  'so',
  'they',
  'feel',
  { word: 'alive.', mark: true },
];

export const introNote =
  'Right now I’m deep in my graduation project, Artlock — and, as always, building something playful on the side.';

// Home "Process" — how you work
export const process = [
  {
    id: 'research',
    title: 'Research',
    text: 'Start with people: who is this for, and what do they actually need?',
  },
  {
    id: 'ideation',
    title: 'Ideation',
    text: 'Lots of rough ideas, fast. Sketches before pixels.',
  },
  {
    id: 'wireframing',
    title: 'Wireframing',
    text: 'Structure first — layout, flow and hierarchy in plain grey boxes.',
  },
  {
    id: 'ui',
    title: 'UI design',
    text: 'Colour, type and motion: the part where it gets a personality.',
  },
  {
    id: 'prototyping',
    title: 'Prototyping',
    text: 'Click it, test it, break it — then build it for real, often in React.',
  },
];

// the moving skills band
export const skills = [
  'UX research',
  'Wireframing',
  'UI design',
  'Prototyping',
  'Interaction design',
  'Motion',
  'Visual identity',
  'Front-end · React',
  'Game UI',
  '3D',
];

// "Bits of me" cards — glyph: 'candle' | 'type' | 'wave' | 'film' | 'hanger' | 'glass'
export const bits = [
  { id: 'horror', glyph: 'candle', title: 'I build horror escape rooms', note: 'for fun. Mystery Hotel is the big one.', tone: 'dark' },
  { id: 'type', glyph: 'type', title: 'Editorial type, always', note: 'big, tight and a little bit loud', tone: 'ivory' },
  { id: 'sound', glyph: 'wave', title: 'Sound counts too', note: 'chimes & ambience, made with Web Audio', tone: 'red' },
  { id: 'cinema', glyph: 'film', title: 'Cinematic > plain', note: 'atmosphere first, then everything else', tone: 'lime' },
  { id: 'fashion', glyph: 'hanger', title: 'Fashion-week sites', note: 'carousels with depth', tone: 'blue' },
  { id: 'glass', glyph: 'glass', title: 'Glass, fog & frost', note: 'clearly a theme', tone: 'glass' },
];

// About page — how you think about design
export const philosophy = [
  { title: 'Atmosphere first', text: 'A mood you can feel in the first second does more than a perfect grid nobody remembers.' },
  { title: 'Design it, then build it', text: 'I prototype in code, so what I design is what actually ships — motion and all.' },
  { title: 'Motion with a reason', text: 'Things move to guide you, to reward you, or to make you smile. Never just because.' },
];

export const aboutIntro = [
  'I’m Janna, a UX/UI designer who loves the space where design turns into something you can actually play with.',
  'Most of what I make starts in Figma and ends up in React — browser games, interactive sites and the odd experiment — with as much atmosphere as I can fit in.',
];
