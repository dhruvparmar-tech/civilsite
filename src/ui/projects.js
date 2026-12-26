import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { placeOf } from '../scene/places.js';
import { formatArea, formatCr, STATUS, TYPE } from './format.js';
import { schematic } from './schematic.js';
import { openLightbox } from './lightbox.js';

gsap.registerPlugin(Flip, ScrollTrigger);

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'ongoing', label: 'Ongoing', test: (i) => i.status === 'ongoing' },
  { id: 'completed', label: 'Completed', test: (i) => i.status === 'completed' },
  { id: 'upcoming', label: 'Upcoming', test: (i) => i.status === 'upcoming' },
  { id: 'design', label: '3D designs', test: (i) => i.status === 'design' || /3D/.test(i.photoKind || '') },
];

// "img/foo" expands to the 800/1600 WebP pair; anything with an extension is used as given
export function imageSources(src) {
  if (/\.[a-z0-9]+$/i.test(src)) return { src, srcset: '' };
  return { src: `${src}-800.webp`, srcset: `${src}-800.webp 800w, ${src}-1600.webp 1600w` };
}

function facts(item) {
  if (item.kind === 'photo') return `<span>${item.kind2}</span>`;
  const value = item.costCr ? formatCr(item.costCr) : item.areaSqFt ? formatArea(item.areaSqFt) : '';
  return `${value ? `<b>${value}</b>` : ''}<span>${[TYPE[item.type] || item.type, item.location].filter(Boolean).join(', ')}</span>`;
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
  return `${media}${status}<span class="tile__body"><span class="tile__name">${title}</span><span class="tile__facts">${facts(item)}</span><span class="tile__cue" aria-hidden="true">View details →</span></span>`;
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

export async function initProjects(scrollTo) {
  const wall = document.getElementById('wall');
  const bar = document.getElementById('filters');
  const res = await fetch('./data/projects.json', { cache: 'no-cache' });
  const data = await res.json();
  const items = buildItems(data);

  // The plain list written in at build time has done its job
  wall.replaceChildren();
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

  const atPlace = (place) => (i) => i.kind === 'project' && placeOf(i.location) === place;

  // A town chosen on the map stands alone; status and type work together
  const pick = { status: FILTERS[0], type: null, place: null, view: 'grid', key: 'costCr', dir: -1 };
  const matches = (i) => (pick.place ? atPlace(pick.place)(i) : pick.status.test(i) && (!pick.type || i.type === pick.type));
  const visible = () => items.filter(matches);
  // Whole rows on both the four and the two column wall; any filter shows everything it finds
  const FIRST = 9;
  const more = document.getElementById('wall-more');
  let short = items.length > FIRST + 3;
  const trimmed = () => short && !pick.place && !pick.type && pick.status === FILTERS[0];

  tiles.forEach((tile, i) => {
    tile.addEventListener('click', () => {
      const list = visible();
      openLightbox(list, list.indexOf(items[i]));
    });
  });

  const chip = (parent, html, onClick, className = 'filter') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.innerHTML = html;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', onClick);
    parent.append(b);
    return b;
  };
  const tally = (n) => `<i>${String(n).padStart(2, '0')}</i>`;

  const statusChips = FILTERS.map((f) =>
    chip(bar, `${f.label}${tally(items.filter(f.test).length)}`, () => update({ status: f, place: null })),
  );
  // Shown only while the wall is narrowed to one town from the map
  const placeChip = chip(bar, '', () => update({ place: null }));

  const typeBar = document.getElementById('types');
  const types = [null, ...Object.keys(TYPE).filter((t) => data.projects.some((p) => p.type === t))];
  const typeChips = types.map((t) =>
    chip(
      typeBar,
      t ? `${TYPE[t]}${tally(data.projects.filter((p) => p.type === t).length)}` : 'All types',
      () => update({ type: t, place: null }),
      'type',
    ),
  );

  const views = ['grid', 'list'];
  const viewChips = views.map((v) =>
    chip(document.getElementById('view-toggle'), v === 'grid' ? 'Grid' : 'List', () => update({ view: v })),
  );

  // The same projects as a specification table, sortable by any column
  const table = document.getElementById('register');
  const COLUMNS = [
    { key: 'name', label: 'Project' },
    { key: 'type', label: 'Type', text: (p) => TYPE[p.type] || p.type },
    { key: 'location', label: 'Location' },
    { key: 'status', label: 'Status', text: (p) => STATUS[p.status] },
    { key: 'areaSqFt', label: 'Area', number: true, text: (p) => (p.areaSqFt ? formatArea(p.areaSqFt) : '–') },
    { key: 'costCr', label: 'Value', number: true, text: (p) => (p.costCr ? formatCr(p.costCr) : '–') },
  ];
  let rows = [];

  function drawTable() {
    const { key, dir } = pick;
    const column = COLUMNS.find((c) => c.key === key);
    // Projects without a figure always go last
    rows = visible()
      .filter((i) => i.kind === 'project')
      .sort((a, b) =>
        column.number
          ? !a[key] - !b[key] || dir * ((a[key] || 0) - (b[key] || 0))
          : dir * String(column.text ? column.text(a) : a[key]).localeCompare(String(column.text ? column.text(b) : b[key])),
      );
    const sum = (k) => rows.reduce((n, p) => n + (p[k] || 0), 0);
    table.innerHTML = `<table>
      <thead><tr>${COLUMNS.map(
        (c) => `<th scope="col" class="col-${c.key}" ${c.key === key ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}>
          <button type="button" data-sort="${c.key}">${c.label}</button></th>`,
      ).join('')}</tr></thead>
      <tbody>${rows
        .map(
          (p, n) => `<tr data-row="${n}">${COLUMNS.map((c) =>
            c.key === 'name'
              ? `<th scope="row"><button type="button">${p.name}</button><small>${TYPE[p.type] || p.type}, ${p.location} · ${STATUS[p.status]}</small></th>`
              : `<td class="col-${c.key}">${c.text ? c.text(p) : p[c.key] || '–'}</td>`,
          ).join('')}</tr>`,
        )
        .join('')}</tbody>
      <tfoot><tr><th scope="row">${rows.length} project${rows.length === 1 ? '' : 's'}</th><td class="col-type"></td><td class="col-location"></td><td class="col-status"></td>
        <td class="col-areaSqFt">${sum('areaSqFt') ? formatArea(sum('areaSqFt')) : '–'}</td><td class="col-costCr">${sum('costCr') ? formatCr(sum('costCr')) : '–'}</td></tr></tfoot>
    </table>
    <p class="register__note">Area is listed for projects where it is on record.</p>`;
  }

  table.addEventListener('click', (e) => {
    const sort = e.target.closest('[data-sort]')?.dataset.sort;
    if (sort) {
      const number = COLUMNS.find((c) => c.key === sort).number;
      update({ key: sort, dir: sort === pick.key ? -pick.dir : number ? -1 : 1 });
      table.querySelector(`[data-sort="${sort}"]`).focus({ preventScroll: true });
      return;
    }
    const row = e.target.closest('[data-row]');
    if (row) openLightbox(rows, Number(row.dataset.row));
  });

  function update(change, animate = true) {
    const before = pick.view;
    Object.assign(pick, change);
    const press = (b, on) => b.setAttribute('aria-pressed', String(on));
    statusChips.forEach((b, i) => press(b, !pick.place && FILTERS[i] === pick.status));
    typeChips.forEach((b, i) => press(b, !pick.place && types[i] === pick.type));
    viewChips.forEach((b, i) => press(b, views[i] === pick.view));
    placeChip.hidden = !pick.place;
    press(placeChip, Boolean(pick.place));
    if (pick.place) {
      placeChip.textContent = `${pick.place} ×`;
      placeChip.setAttribute('aria-label', `${pick.place}, clear this filter`);
    }

    const list = pick.view === 'list';
    const none = !visible().some((i) => !list || i.kind === 'project');
    empty.hidden = !none;
    if (list && !none) drawTable();
    table.hidden = !list || none;
    wall.hidden = list && !none;

    const moving = animate && !list && before === 'grid';
    const state = moving && Flip.getState(tiles);
    const cut = trimmed();
    more.hidden = list || !cut;
    more.textContent = `Show all ${items.length}`;
    items.forEach((i, n) => {
      i.el.style.display = !list && matches(i) && (!cut || n < FIRST) ? '' : 'none';
    });
    if (!moving) {
      ScrollTrigger.refresh();
      return;
    }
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
  more.addEventListener('click', () => {
    short = false;
    update({});
    items[FIRST].el.focus({ preventScroll: true });
  });
  update({}, false);

  function showPlace(place) {
    // Coming from the map the wall is off screen, and animating it would interrupt the scroll up to it
    update({ place }, false);
    placeChip.focus({ preventScroll: true });
    // Once the page has settled at its new height
    requestAnimationFrame(() => requestAnimationFrame(() => scrollTo(document.getElementById('register-bar'))));
  }

  function open(id, place) {
    const list = items.filter(atPlace(place));
    openLightbox(list, list.findIndex((i) => i.id === id));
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
  return { projects: data.projects, open, showPlace };
}

// The headline figures always follow the data file
function publishStats(projects) {
  const live = projects.filter((p) => p.status !== 'upcoming');
  const value = live.reduce((sum, p) => sum + (p.costCr || 0), 0);
  const building = projects.filter((p) => p.status === 'ongoing').reduce((sum, p) => sum + (p.areaSqFt || 0), 0);
  document.getElementById('stat-value').textContent = `₹${Math.floor(value)} Cr+`;
  document.getElementById('stat-area').textContent = `${(building / 100000).toFixed(2)} lakh`;
  document.getElementById('stat-projects').textContent = live.length;
  document.getElementById('trust-projects').textContent = live.length;
}
