import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './map.css';
import { PLACES, placeOf } from '../scene/places.js';
import { formatCr, STATUS } from './format.js';
import { track } from './stats.js';

const count = (n) => `${n} project${n === 1 ? '' : 's'}`;

// Upcoming work is listed but, as in the headline figures, not counted
function groupByTown(projects) {
  const towns = new Map();
  projects.forEach((p) => {
    const name = placeOf(p.location);
    if (!name) return;
    if (!towns.has(name)) towns.set(name, { name, projects: [], built: 0, value: 0, active: false });
    const t = towns.get(name);
    t.projects.push(p);
    if (p.status !== 'upcoming') {
      t.built += 1;
      t.value += p.costCr || 0;
    }
    if (p.status === 'ongoing') t.active = true;
  });
  return [...towns.values()].sort((a, b) => b.value - a.value);
}

const summary = (t) => (t.built ? [count(t.built), t.value && formatCr(t.value)].filter(Boolean).join(' · ') : `${t.projects.length} upcoming`);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function initMap({ projects, open, showPlace }) {
  const section = document.getElementById('map');
  const view = document.getElementById('map-view');
  const canvas = document.getElementById('map-canvas');
  const pinLayer = document.getElementById('map-pins');
  const panel = document.getElementById('map-panel');
  const needle = document.getElementById('map-north');
  const towns = groupByTown(projects);
  const mapped = towns.filter((t) => PLACES[t.name]).map((t) => ({ ...t, lat: PLACES[t.name][0], lon: PLACES[t.name][1] }));
  const top = Math.max(...towns.map((t) => t.value), 1);
  let map = null;
  let selected = null;

  const labels = new Map(
    mapped.map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mappin';
      b.innerHTML = `<b>${esc(t.name)}</b><span>${summary(t)}</span>`;
      b.setAttribute('aria-label', `${t.name}, ${summary(t)}`);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => select(t.name));
      hoverable(b, t.name);
      pinLayer.append(b);
      return [t.name, b];
    }),
  );

  function hover(name) {
    map?.hover(name);
    labels.forEach((b, n) => b.classList.toggle('is-hot', n === name));
    panel.querySelectorAll('[data-town]').forEach((b) => b.classList.toggle('is-hot', b.dataset.town === name));
  }

  function hoverable(el, name) {
    el.addEventListener('pointerenter', () => hover(name));
    el.addEventListener('pointerleave', () => hover(null));
    el.addEventListener('focus', () => hover(name));
    el.addEventListener('blur', () => hover(null));
  }

  function renderPanel() {
    fillPanel();
    // A list longer than its box takes the wheel from the page's smooth scrolling
    const list = panel.querySelector('.maplist');
    list.toggleAttribute('data-lenis-prevent', list.scrollHeight > list.clientHeight + 1);
  }

  function fillPanel() {
    const t = towns.find((x) => x.name === selected);
    if (!t) {
      panel.innerHTML = `
        <p class="tag tag--gold">${count(projects.length)} · ${towns.length} locations</p>
        <ul class="maplist">${towns
          .map(
            (x) => `<li><button type="button" data-town="${esc(x.name)}" style="--share:${(x.value / top).toFixed(3)}">
              <b>${esc(x.name)}</b><span>${summary(x)}</span></button></li>`,
          )
          .join('')}</ul>`;
      panel.querySelectorAll('[data-town]').forEach((b) => hoverable(b, b.dataset.town));
      return;
    }
    panel.innerHTML = `
      <button type="button" class="mapback" data-back><svg aria-hidden="true"><use href="#i-arrow" /></svg> All locations</button>
      <h3>${esc(t.name)}</h3>
      <p class="mapsum">${summary(t)}</p>
      <ul class="maplist maplist--projects">${t.projects
        .map(
          (p) => `<li><button type="button" data-project="${esc(p.id)}">
            <b>${esc(p.name)}</b><span>${STATUS[p.status]}${p.costCr ? ` · ${formatCr(p.costCr)}` : ''}</span></button></li>`,
        )
        .join('')}</ul>
      <button type="button" class="btn btn--gold" data-filter>Filter the register</button>`;
  }

  function select(name) {
    const had = panel.contains(document.activeElement);
    selected = name === selected ? null : name;
    if (selected) track('Map town', { town: selected });
    map?.select(selected);
    hover(null);
    labels.forEach((b, n) => b.setAttribute('aria-pressed', String(n === selected)));
    pinLayer.classList.toggle('has-selection', Boolean(selected));
    const before = panel.offsetHeight;
    renderPanel();
    if (had) panel.querySelector('button')?.focus({ preventScroll: true });
    if (panel.offsetHeight !== before) ScrollTrigger.refresh();
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.town) select(b.dataset.town);
    else if (b.dataset.project) open(b.dataset.project, selected);
    else if ('filter' in b.dataset) showPlace(selected);
    else select(null);
  });
  section.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selected && document.getElementById('lightbox').hidden) select(null);
  });

  // Labels sit over their beacons; any that would overlap move up out of the way
  function placeLabels(points, yaw) {
    const width = view.clientWidth;
    const placed = [];
    points
      .filter((p) => {
        const inside = p.x > 0 && p.x < width && p.y > 0 && p.y < view.clientHeight;
        labels.get(p.name).style.visibility = inside ? '' : 'hidden';
        return inside;
      })
      .map((p) => ({ ...p, el: labels.get(p.name) }))
      .map((p) => ({ ...p, w: p.el.offsetWidth, h: p.el.offsetHeight }))
      .sort((a, b) => b.y - a.y)
      .forEach((p) => {
        const x = Math.min(width - p.w / 2 - 6, Math.max(p.w / 2 + 6, p.x));
        let y = Math.max(p.y, p.h + 6);
        for (let hit = true, guard = 0; hit && guard < 12; guard++) {
          hit = false;
          for (const q of placed) {
            if (Math.abs(q.x - x) < (q.w + p.w) / 2 + 4 && y > q.y - q.h - 4 && y - p.h - 4 < q.y) {
              y = q.y - q.h - 4;
              hit = true;
            }
          }
        }
        placed.push({ x, y, w: p.w, h: p.h });
        p.el.style.setProperty('--lead', `${Math.max(0, p.y - y).toFixed(1)}px`);
        p.el.style.setProperty('--lean', `${(p.x - x).toFixed(1)}px`);
        p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      });
    needle.style.transform = `rotate(${yaw}rad)`;
  }

  // Drag turns the model. Vertical swipes on touch screens still scroll the page (touch-action in map.css).
  let drag = null;
  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!map) return;
    if (!drag) {
      const name = map.pick(...local(e));
      hover(name);
      canvas.style.cursor = name ? 'pointer' : '';
      return;
    }
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.moved > 5) map.orbit(dx, e.pointerType === 'touch' ? 0 : dy);
  });
  canvas.addEventListener('pointerup', (e) => {
    const click = drag && drag.moved <= 5;
    drag = null;
    if (!click || !map) return;
    const name = map.pick(...local(e));
    if (name) select(name);
    else if (selected) select(null);
  });
  view.addEventListener('pointerenter', () => map?.hold(true));
  view.addEventListener('pointerleave', () => map?.hold(false));
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('pointerleave', () => !drag && hover(null));

  renderPanel();

  // Without WebGL the list of locations does the whole job
  const flatten = (err) => {
    if (err) console.error('3D map unavailable, showing the list only', err);
    map?.stop();
    map = null;
    section.classList.add('map--flat');
    ScrollTrigger.refresh();
  };
  if (/[?&]flat\b/.test(location.search)) return flatten();
  canvas.addEventListener('webglcontextlost', () => flatten(new Error('WebGL context lost')));

  let visible = false;
  let loading = false;
  new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting || loading) return;
      loading = true;
      try {
        const { createMap } = await import('../scene/map.js');
        map = createMap(canvas, mapped, {
          still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onFrame: placeLabels,
        });
        map.select(selected);
        new ResizeObserver(() => map?.resize()).observe(canvas);
        if (visible) map.start();
        view.classList.add('is-ready');
      } catch (err) {
        flatten(err);
      }
    },
    { rootMargin: '900px 0px' },
  ).observe(view);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) map?.start();
    else map?.stop();
  }).observe(view);
}
