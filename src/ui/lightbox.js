import { track } from './stats.js';
import { schematic } from './schematic.js';
import { formatArea, formatCr, STATUS, TYPE } from './format.js';
import { imageSources } from './projects.js';

const WHATSAPP = 'https://wa.me/919426454454?text=';

const box = document.getElementById('lightbox');
const stage = document.getElementById('lb-stage');
const info = document.getElementById('lb-info');
const prev = document.getElementById('lb-prev');
const next = document.getElementById('lb-next');

let list = [];
let index = 0;
let photo = 0;
let returnFocus = null;
let onToggle = () => {};
let massing = null;
let turn = 0; // ignores a model that finishes loading after the visitor has moved on

function showModel(type) {
  const mine = turn;
  if (document.documentElement.classList.contains('no3d')) return;
  import('../scene/massing.js')
    .then((m) => {
      if (mine !== turn || box.hidden) return;
      massing = m;
      const host = stage.querySelector('.schematic-large');
      host.style.cssText = 'position:absolute;inset:8px;width:auto';
      m.showMassing(host, type);
    })
    .catch((err) => console.error('3D preview unavailable, keeping the drawing', err));
}

export const lightboxHooks = (fn) => {
  onToggle = fn;
};

function row(label, value) {
  return value ? `<div><dt>${label}</dt><dd>${value}</dd></div>` : '';
}

function photosOf(item) {
  if (item.kind === 'photo') return [item.src];
  return item.photos || [];
}

function render() {
  const item = list[index];
  const photos = photosOf(item);
  const title = item.kind === 'photo' ? item.title : item.name;
  turn++;
  massing?.hideMassing();

  if (photos.length) {
    const { src, srcset } = imageSources(photos[photo]);
    stage.innerHTML = `<img src="${src}" ${srcset ? `srcset="${srcset}" sizes="(max-width: 900px) 100vw, 70vw"` : ''} alt="${item.alt}" />`;
  } else {
    stage.innerHTML = `<div class="schematic-large">${schematic(item.type, item.id)}</div>`;
    showModel(item.type);
  }

  const details =
    item.kind === 'photo'
      ? `<p>${item.note || ''}</p>`
      : `<dl>
          ${row('Location', item.location)}
          ${row('Type', TYPE[item.type])}
          ${row('Area', item.areaSqFt ? formatArea(item.areaSqFt) : '')}
          ${row('Project value', item.costCr ? formatCr(item.costCr) : '')}
          ${row('Status', STATUS[item.status])}
        </dl>
        ${item.note ? `<p>${item.note}</p>` : ''}
        ${photos.length ? '' : '<p>Illustrative model by building type, not the actual design. Site photos for this project are being added.</p>'}`;

  const thumbs =
    photos.length > 1
      ? `<div class="lightbox__thumbs">${photos
          .map((p, i) => {
            const t = imageSources(p);
            return `<button type="button" data-photo="${i}" aria-label="Photo ${i + 1}" aria-current="${i === photo}"><img src="${t.src}" alt="" /></button>`;
          })
          .join('')}</div>`
      : '';

  const ask = encodeURIComponent(`Hello Triparimaan, I saw "${title}" on your website and would like to discuss a similar project.`);
  info.innerHTML = `
    <p class="tag tag--gold">${item.kind === 'photo' ? item.kind2 : item.photoKind || STATUS[item.status]}</p>
    <h3>${title}</h3>
    ${details}
    ${thumbs}
    <a class="btn btn--gold" href="${WHATSAPP}${ask}" target="_blank" rel="noopener">Ask about this</a>
    ${item.kind === 'photo' ? '' : '<button class="btn btn--ghost" type="button" data-copy="" data-what="Project details">Copy details</button>'}`;
  const copy = info.querySelector('[data-copy]');
  if (copy) {
    copy.dataset.copy = [
      item.name,
      `Location: ${item.location}`,
      `Type: ${TYPE[item.type] || item.type}`,
      item.areaSqFt && `Area: ${formatArea(item.areaSqFt)}`,
      item.costCr && `Project value: ${formatCr(item.costCr)}`,
      `Status: ${STATUS[item.status]}`,
      'By Triparimaan, The Design Studio, +91 94264 54454',
    ].filter(Boolean).join('\n');
  }

  prev.hidden = next.hidden = list.length < 2;
}

function move(step) {
  index = (index + step + list.length) % list.length;
  photo = 0;
  render();
}

function onKey(e) {
  if (e.key === 'Escape') closeLightbox();
  else if (e.key === 'ArrowLeft') move(-1);
  else if (e.key === 'ArrowRight') move(1);
  else if (e.key === 'Tab') {
    const focusable = [...box.querySelectorAll('button:not([hidden]), a[href]')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

export function openLightbox(items, start) {
  list = items;
  index = start;
  photo = 0;
  returnFocus = document.activeElement;
  render();
  box.hidden = false;
  onToggle(true);
  document.addEventListener('keydown', onKey);
  document.getElementById('lb-close').focus();
  track('Project opened', { name: items[start].name || items[start].title });
}

export function closeLightbox() {
  turn++;
  massing?.hideMassing();
  box.hidden = true;
  onToggle(false);
  document.removeEventListener('keydown', onKey);
  returnFocus?.focus();
}

document.getElementById('lb-close').addEventListener('click', closeLightbox);
prev.addEventListener('click', () => move(-1));
next.addEventListener('click', () => move(1));
info.addEventListener('click', (e) => {
  const t = e.target.closest('[data-photo]');
  if (!t) return;
  photo = Number(t.dataset.photo);
  render();
});

// Swipe between items on touch screens
let touchX = null;
stage.addEventListener('touchstart', (e) => {
  // Dragging the 3D model must not flip to the next project
  touchX = e.target.tagName === 'CANVAS' ? null : e.touches[0].clientX;
}, { passive: true });
stage.addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 48) move(dx < 0 ? 1 : -1);
}, { passive: true });
