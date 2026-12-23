import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { schematic } from './schematic.js';
import { openLightbox } from './lightbox.js';

gsap.registerPlugin(Flip, ScrollTrigger);

const STATUS = { ongoing: 'Ongoing', completed: 'Completed', upcoming: 'Upcoming', design: '3D design' };
const TYPE = {
  warehouse: 'Warehouse',
  township: 'Township',
  hotel: 'Hotel',
  factory: 'Factory',
  yard: 'Yard development',
  corporate: 'Corporate house',
};

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'ongoing', label: 'Ongoing', test: (i) => i.status === 'ongoing' },
  { id: 'completed', label: 'Completed', test: (i) => i.status === 'completed' },
  { id: 'upcoming', label: 'Upcoming', test: (i) => i.status === 'upcoming' },
  { id: 'design', label: '3D designs', test: (i) => i.status === 'design' || /3D/.test(i.photoKind || '') },
];

export const formatCr = (v) => `₹${Number(v).toFixed(2).replace(/\.00$/, '')} Cr`;
export const formatArea = (v) => `${Math.round(v).toLocaleString('en-IN')} sq ft`;

// "img/foo" expands to the 800/1600 WebP pair; anything with an extension is used as given
export function imageSources(src) {
  if (/\.[a-z0-9]+$/i.test(src)) return { src, srcset: '' };
  return { src: `${src}-800.webp`, srcset: `${src}-800.webp 800w, ${src}-1600.webp 1600w` };
}

function metaLine(item) {
  const bits = [item.location];
  if (item.costCr) bits.push(formatCr(item.costCr));
  else if (item.areaSqFt) bits.push(formatArea(item.areaSqFt));
  return bits.filter(Boolean).join(' · ');
}

function tileHTML(item) {
  const photo = item.kind === 'photo' ? item.src : item.photos?.[0];
  const status = `<span class="tile__status" data-status="${item.status}">${STATUS[item.status] || item.status}</span>`;
  let media;
  if (photo) {
    const { src, srcset } = imageSources(photo);
    const sizes = item.size === 'big' || item.size === 'wide' ? '(max-width: 900px) 100vw, 50vw' : '(max-width: 900px) 50vw, 25vw';
    media = `<img src="${src}" ${srcset ? `srcset="${srcset}" sizes="${sizes}"` : ''} alt="${item.alt}" loading="lazy" decoding="async" />`;
  } else {
    media = `<span class="tile__schematic">${schematic(item.type, item.id)}</span>`;
  }
  const title = item.kind === 'photo' ? item.title : item.name;
  const meta = item.kind === 'photo' ? item.kind2 : metaLine(item);
  return `${media}${status}<span class="tile__body"><span class="tile__name">${title}</span><span class="tile__meta">${meta}</span></span>`;
}

function buildItems({ projects, gallery }) {
  const decorate = (p) => ({
    ...p,
    kind: 'project',
    size: p.photos?.length ? 'big' : 'one',
    alt: `${p.name}, ${p.location}`,
  });
  const ranked = (s) => projects.filter((p) => p.status === s).sort((a, b) => (b.costCr || 0) - (a.costCr || 0));
  const list = [...ranked('upcoming'), ...ranked('ongoing'), ...ranked('completed')].map(decorate);

  const photos = list.filter((p) => p.photos?.length);
  const rest = list.filter((p) => !p.photos?.length);
  const shots = gallery.map((g, i) => ({
    ...g,
    kind: 'photo',
    kind2: g.kind,
    size: g.tall ? 'tall' : g.wide || i === 0 ? 'big' : 'wide',
    alt: g.title,
  }));

  // Photos lead, then break up the run of line drawings
  const out = [...photos];
  const queue = [...shots];
  rest.forEach((item, i) => {
    if (i % 4 === 0 && queue.length) out.push(queue.shift());
    out.push(item);
  });
  return [...out, ...queue];
}

export async function initProjects() {
  const wall = document.getElementById('wall');
  const bar = document.getElementById('filters');
  const res = await fetch('./data/projects.json', { cache: 'no-cache' });
  const data = await res.json();
  const items = buildItems(data);

  const tiles = items.map((item) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tile${item.size === 'one' ? '' : ` tile--${item.size}`}`;
    b.dataset.cursor = 'Open';
    b.innerHTML = tileHTML(item);
    const label = item.kind === 'photo' ? item.title : `${item.name}, ${STATUS[item.status]}, ${item.location}`;
    b.setAttribute('aria-label', label);
    item.el = b;
    wall.append(b);
    return b;
  });

  const empty = document.createElement('div');
  empty.className = 'wall__empty';
  empty.hidden = true;
  empty.innerHTML = `
    <p class="tag tag--gold">On the drawing board</p>
    <h3>Your project could be next.</h3>
    <p>Planning a warehouse, factory or township in Kutch or Mundra SEZ? Talk to us before you finalise the site.</p>
    <a class="btn btn--gold" href="#contact">Start a project</a>`;
  wall.append(empty);

  let active = FILTERS[0];
  const visible = () => items.filter(active.test);

  tiles.forEach((tile, i) => {
    tile.addEventListener('click', () => {
      const list = visible();
      openLightbox(list, list.indexOf(items[i]));
    });
  });

  const buttons = FILTERS.map((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filter';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', f === active);
    const n = items.filter(f.test).length;
    b.innerHTML = `${f.label}<i>${String(n).padStart(2, '0')}</i>`;
    b.addEventListener('click', () => apply(f, b));
    bar.append(b);
    return b;
  });

  function apply(filter, button) {
    if (filter === active) return;
    active = filter;
    buttons.forEach((b) => b.setAttribute('aria-selected', b === button));
    const state = Flip.getState(tiles);
    items.forEach((item) => {
      item.el.style.display = filter.test(item) ? '' : 'none';
    });
    empty.hidden = visible().length > 0;
    Flip.from(state, {
      duration: 0.55,
      ease: 'power3.inOut',
      stagger: 0.012,
      scale: false,
      absolute: false,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.012 }),
      onLeave: (els) => gsap.to(els, { opacity: 0, duration: 0.2 }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }

  ScrollTrigger.batch(tiles, {
    start: 'top 92%',
    once: true,
    onEnter: (els) =>
      gsap.fromTo(
        els,
        { clipPath: 'inset(100% 0 0 0)' },
        { clipPath: 'inset(0% 0 0 0)', duration: 0.9, ease: 'power3.out', stagger: 0.07, clearProps: 'clipPath' },
      ),
  });

  publishStats(data.projects);
  ScrollTrigger.refresh();
}

// The headline figures always follow the data file
function publishStats(projects) {
  const live = projects.filter((p) => p.status !== 'upcoming');
  const value = live.reduce((sum, p) => sum + (p.costCr || 0), 0);
  const building = projects.filter((p) => p.status === 'ongoing').reduce((sum, p) => sum + (p.areaSqFt || 0), 0);
  document.getElementById('stat-value').textContent = `₹${Math.floor(value)} Cr+`;
  document.getElementById('stat-area').textContent = `${(building / 100000).toFixed(2)} lakh`;
  document.getElementById('stat-projects').textContent = live.length;
}

export { STATUS, TYPE };
