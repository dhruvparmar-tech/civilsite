import { CHAPTERS } from '../scene/config.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));

const SPECS = {
  'Total station': 'Survey instrument used to set out the boundary and levels before design starts.',
  'Tower crane': 'Lifts the columns, trusses and purlins into place during erection.',
  'Mezzanine floor · +7.6 m': 'Upper storage floor 7.6 m above ground, beyond the ridge line.',
  'Loading docks': 'Roller shutter doors, 4.5 m wide and high, for truck loading.',
};

function showSpec(title) {
  document.querySelector('.spec')?.remove();
  const card = document.createElement('div');
  card.className = 'spec';
  card.setAttribute('role', 'dialog');
  card.innerHTML = `<strong>${title}</strong><p>${SPECS[title]}</p><button type="button">Close</button>`;
  card.querySelector('button').onclick = () => card.remove();
  document.body.append(card);
  window.addEventListener('scroll', () => card.remove(), { once: true, passive: true });
}

const STAGES = {
  hero: 'Concept',
  survey: 'Survey',
  planning: 'Planning',
  liaison: 'Liaisoning',
  structure: 'Structure',
  cost: 'Estimation',
  tender: 'Tender',
  manage: 'Erection',
  supervise: 'Envelope',
  complete: 'Handover',
};

// Drawing callouts pinned to points in the model while their stage is on screen
const PINS = [
  { text: 'Total station', pos: [34, 3, 54], range: [0.085, 0.145] },
  { text: 'Boundary stake', pos: [50, 1.6, 24], range: [0.105, 0.145] },
  { text: 'Ridge ventilator · 148 m run', pos: [8.5, 10.6, 40], range: [0.335, 0.385] },
  { text: 'Grid A · road side', pos: [24.3, 4, 30], range: [0.345, 0.385] },
  { text: 'Steel take-off', pos: [8.5, 9.4, 14], range: [0.395, 0.445] },
  { text: '3 m canopy', pos: [26, 3.3, 14], range: [0.405, 0.445] },
  { text: 'Foundation pedestals', pos: [24.3, 0.6, 26], range: [0.545, 0.59] },
  { text: 'Tower crane', pos: [45, 36, -10], range: [0.585, 0.63] },
  { text: 'Mezzanine floor · +7.6 m', pos: [8.5, 5, -14], range: [0.62, 0.66] },
  { text: 'Insulated roof with skylights', pos: [2, 8, -10], range: [0.785, 0.81] },
  { text: 'Loading docks', pos: [27, 3, -4.5], range: [0.862, 0.89] },
];

export function initStory(stage, { section, closing }) {
  const hero = document.getElementById('hero');
  const cue = document.getElementById('scrollcue');
  const hud = document.getElementById('hud');
  const skip = document.getElementById('skip');
  const note = section.querySelector('.story__note');
  const sheet = document.getElementById('hud-sheet');
  const stageName = document.getElementById('hud-stage');
  const build = document.getElementById('hud-build');
  const acts = [...hud.querySelectorAll('.hud__act')];

  const chapters = CHAPTERS.filter((c) => c.service !== undefined).map((c, i) => ({
    ...c,
    el: section.querySelector(`[data-chapter="${c.id}"]`),
    index: i + 1,
    shown: -1,
  }));

  const pinLayer = document.getElementById('pins');
  const pins = PINS.map((pin) => {
    const el = document.createElement('div');
    el.className = 'pin';
    el.innerHTML = SPECS[pin.text] ? `<button type="button"><span>${pin.text} +</span></button>` : `<span>${pin.text}</span>`;
    el.querySelector('button')?.addEventListener('click', () => showSpec(pin.text));
    el.style.visibility = 'hidden';
    pinLayer.append(el);
    return { ...pin, el, vec: { x: pin.pos[0], y: pin.pos[1], z: pin.pos[2] }, on: false };
  });

  let target = 0;
  let current = 0;
  let introDone = false;

  const measure = () => {
    const rect = section.getBoundingClientRect();
    target = clamp(-rect.top / (rect.height - window.innerHeight));
    if (rect.bottom < 0) target = 1;
  };

  function drawOverlay(p, project) {
    const heroOut = seg(p, 0.006, 0.026);
    if (introDone) {
      hero.style.opacity = 1 - heroOut;
      hero.style.transform = `translate3d(0, ${-heroOut * 46}px, 0)`;
      hero.style.visibility = heroOut >= 1 ? 'hidden' : 'visible';
      hero.style.pointerEvents = heroOut > 0.5 ? 'none' : 'auto';
      cue.style.opacity = 1 - seg(p, 0.002, 0.016);
    }

    let live = null;
    chapters.forEach((c) => {
      const [a, b] = c.range;
      const inT = seg(p, a, a + 0.012);
      const outT = c.id === 'complete' ? 0 : seg(p, b - 0.012, b);
      const alpha = Math.round(Math.min(inT, 1 - outT) * 100) / 100;
      if (alpha > 0) live = c;
      if (alpha === c.shown) return;
      c.shown = alpha;
      c.el.style.opacity = alpha;
      c.el.style.visibility = alpha > 0 ? 'visible' : 'hidden';
      c.el.style.transform = `translate3d(0, ${(1 - alpha) * (outT > 0 ? -22 : 26)}px, 0)`;
    });

    const hudAlpha = seg(p, 0.03, 0.05);
    hud.style.opacity = hudAlpha;
    skip.style.opacity = hudAlpha;
    skip.style.pointerEvents = hudAlpha > 0.5 ? 'auto' : 'none';
    note.style.opacity = hudAlpha;
    hud.style.pointerEvents = hudAlpha > 0.5 ? 'auto' : 'none';

    const fills = [seg(p, 0.05, 0.3), seg(p, 0.3, 0.53), seg(p, 0.53, 1)];
    acts.forEach((a, i) => {
      a.style.setProperty('--fill', fills[i]);
      a.classList.toggle('is-on', fills[i] > 0 && (fills[i] < 1 || i === 2));
    });

    const key = live ? live.id : p < 0.05 ? 'hero' : null;
    if (key) {
      sheet.textContent = `0${live ? live.index : 0} / 09`;
      stageName.textContent = STAGES[key];
    }
    build.textContent = `${Math.round(seg(p, 0.53, 0.97) * 100)}%`;

    pins.forEach((pin) => {
      const [a, b] = pin.range;
      const alpha = Math.min(seg(p, a, a + 0.008), 1 - seg(p, b - 0.008, b));
      if (alpha <= 0) {
        if (pin.on) {
          pin.on = false;
          pin.el.style.opacity = 0;
          pin.el.style.visibility = 'hidden';
        }
        return;
      }
      pin.on = true;
      pin.el.style.visibility = 'visible';
      const s = project(pin.vec);
      pin.el.style.opacity = s.behind ? 0 : alpha;
      pin.el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) translateY(-50%)`;
    });
  }

  stage.onFrame((dt) => {
    measure();
    const k = 1 - Math.exp(-dt * 7);
    current += (target - current) * k;
    if (Math.abs(target - current) < 0.00008) current = target;
    stage.setProgress(current);
    drawOverlay(current, stage.project);

    // The closing shot drifts round the finished building as the page scrolls past it
    const c = closing.getBoundingClientRect();
    const passed = clamp(1 - c.bottom / (window.innerHeight + c.height));
    stage.orbit(c.top < window.innerHeight ? (passed - 0.5) * 0.34 : 0);
  });

  return {
    introDone() {
      introDone = true;
    },
    jumpTo(p) {
      measure();
      current = p;
    },
  };
}
