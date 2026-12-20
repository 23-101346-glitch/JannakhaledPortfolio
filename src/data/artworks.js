// Pictures used around the site (intro, menu, about, process, project fallbacks).
// They are all Janna's own work: screenshots of her live sites and app designs in /public/placeholders.
const pic = (file) => `${import.meta.env.BASE_URL}placeholders/${file}`;

const vessel = pic('site-egyptfashionweek.jpg');
const monolith = pic('archive-home.jpg');
const stack = pic('dive-hero.jpg');
const bloom = pic('site-freshfood.jpg');
const arches = pic('site-anxiety.jpg');
const orbit = pic('trips-cover.jpg');
const twist = pic('site-eventtix.jpg');
const type = pic('site-industries.jpg');
const pedestal = pic('site-porsche.jpg');
const cubes = pic('site-skine.jpg');
const capsules = pic('site-universityfestival.jpg');
const droplet = pic('site-divingspecials.jpg');

export const art = { vessel, monolith, stack, bloom, arches, orbit, twist, type, pedestal, cubes, capsules, droplet };

const artworks = [
  { id: 'vessel', title: 'Egypt Fashion Week', image: vessel },
  { id: 'arches', title: 'Breathe Easy', image: arches },
  { id: 'twist', title: 'EventTix', image: twist },
  { id: 'type', title: 'Egyptian Heavy Industries', image: type },
  { id: 'pedestal', title: 'Porsche 911', image: pedestal },
  { id: 'cubes', title: 'SKINÉ', image: cubes },
  { id: 'capsules', title: 'UniVerse Festival', image: capsules },
  { id: 'droplet', title: 'Diving Specials', image: droplet },
];

export default artworks;
