import { gsap } from 'gsap';
import './tour.css';
import { track } from './stats.js';

// Guided flight through the finished warehouse. Positions are scene units (0.6 to a metre).
// Each stop flies from -> to while its caption is read. `cut` fades instead of flying, wherever
// the straight line between two stops would pass through a wall or a tree.
// Figures come from src/scene/plan.js.
const STOPS = [
  {
    title: 'The whole site',
    text: 'A 148 metre warehouse, set out to fit an angled plot with a road on two sides.',
    from: [96, 78, 118], to: [80, 60, 112], look: [0, 0, 2],
  },
  {
    title: 'Admin block',
    text: 'Offices on three levels at the front corner, with tall glazing facing the road.',
    from: [70, 17, 84], to: [58, 12, 74], look: [20, 4.5, 38],
  },
  {
    title: 'Loading docks',
    text: 'Eight roller shutters, each 4.5 metres wide and high, under a 3 metre canopy.',
    from: [40, 6.5, -19], to: [38, 5.4, -11], look: [24.5, 2.4, 20], cut: true, close: true,
  },
  {
    title: 'Storage hall',
    text: 'Portal frames carry the roof, rising to 15.75 metres at the ridge.',
    from: [17, 2.6, 27], to: [16, 3, 12], look: [9, 4.6, -30], cut: true, close: true,
  },
  {
    title: 'Mezzanine floor',
    text: 'A second storage level 7.6 metres up adds floor space inside the same building.',
    from: [4, 6.3, 3], to: [1, 6.3, -9], look: [-6, 5.7, -40], cut: true, close: true,
  },
  {
    title: 'Roof and rear wall',
    text: 'Skylights bring daylight into the bays, and the rear wall follows the angle of the plot.',
    from: [-66, 44, 44], to: [-52, 38, 60], look: [-2, 4, -2], cut: true,
  },
  {
    title: 'Handed over, lights on',
    text: 'From first survey to final handover, by one team.',
    from: [84, 20, 96], to: [76, 15, 86], look: [6, 4, 6], dusk: 1,
  },
];
const FLY = 2.8;
const HOLD = 6.5;
const DAY = 0.25;

export function initTour(stage, lock, explore) {
  let api = null;
  let root = null;
  let opener = null;
  let busy = false;
  let clip = null;
  let index = 0;
  let playing = true;
  // The camera and light as they are right now
  const cam = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, lift: 0, light: DAY };

  // Tall phone screens see less sideways, so wide views stand further back, and the caption
  // takes the lower part, so the picture moves up
  const tall = () => window.innerWidth < window.innerHeight;
  const pose = (stop, at) => {
    const pull = !stop.close && tall() ? 1.6 : 1;
    const [x, y, z] = at.map((v, i) => stop.look[i] + (v - stop.look[i]) * pull);
    return { x, y, z, tx: stop.look[0], ty: stop.look[1], tz: stop.look[2], lift: tall() ? (stop.dusk ? 0.24 : 0.17) : 0 };
  };
  let shown = null;
  const apply = () => {
    api.fly([cam.x, cam.y, cam.z], [cam.tx, cam.ty, cam.tz], cam.lift);
    if (cam.light !== shown) {
      shown = cam.light;
      api.light(cam.light);
    }
  };

  const $ = (s) => root.querySelector(s);

  function setPlaying(on) {
    playing = on;
    $('[data-play]').textContent = on ? 'Pause' : 'Play';
    clip?.paused(!on);
  }

  function go(n, first = false) {
    clip?.kill();
    const back = STOPS[index];
    const stop = STOPS[n];
    // Neighbours only: jumping back over a cut stop would also cross a wall
    const cut = first || stop.cut || (n < index && back.cut) || Math.abs(n - index) > 1;
    index = n;
    const last = n === STOPS.length - 1;
    const light = stop.dusk ?? DAY;
    const bars = [...root.querySelectorAll('.tour__bars i')];
    bars.forEach((b, i) => b.style.setProperty('--fill', i < n ? 1 : 0));

    const caption = () => {
      $('.tour__count').textContent = `${String(n + 1).padStart(2, '0')} / ${String(STOPS.length).padStart(2, '0')}`;
      $('h2').textContent = stop.title;
      $('.tour__text').textContent = stop.text;
      $('.tour__end').hidden = !last;
      $('[data-prev]').disabled = n === 0;
      $('[data-next]').hidden = last;
      gsap.fromTo('.tour__say', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' });
    };

    clip = gsap.timeline({
      onUpdate() {
        bars[n].style.setProperty('--fill', this.progress());
      },
      onComplete: () => (last ? setPlaying(false) : go(n + 1)),
    });
    if (cut) {
      clip
        .to('.tour__veil', { opacity: 1, duration: first ? 0 : 0.35 })
        .add(() => {
          Object.assign(cam, pose(stop, stop.from), { light });
          apply();
          caption();
        })
        .to('.tour__veil', { opacity: 0, duration: 0.6 });
    } else {
      clip.add(caption, 0.4).to(cam, { ...pose(stop, stop.from), light, duration: FLY, ease: 'power2.inOut', onUpdate: apply }, 0);
    }
    clip.to(cam, { ...pose(stop, stop.to), duration: HOLD, ease: 'sine.inOut', onUpdate: apply }, cut ? '-=0.6' : '>');
    if (!playing) setPlaying(true);
  }

  function close(returnFocus = true) {
    if (!root) return;
    clip?.kill();
    clip = null;
    api.exit();
    root.remove();
    root = null;
    document.documentElement.classList.remove('exploring');
    lock(false);
    if (returnFocus) opener.focus({ preventScroll: true });
  }

  async function open(button) {
    if (root || busy) return;
    busy = true;
    try {
      api = await stage.explore();
    } finally {
      busy = false;
    }
    opener = button;
    shown = null;
    playing = true;
    lock(true);
    document.documentElement.classList.add('exploring');
    root = document.createElement('div');
    root.className = 'tour';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Guided 3D tour of the warehouse');
    root.innerHTML = `
      <div class="tour__veil"></div>
      <button type="button" class="tour__close" data-close aria-label="Close the tour">×</button>
      <div class="tour__card">
        <div class="tour__bars" aria-hidden="true">${'<i></i>'.repeat(STOPS.length)}</div>
        <div class="tour__say" aria-live="polite">
          <p class="tour__count"></p>
          <h2></h2>
          <p class="tour__text"></p>
          <div class="tour__end" hidden>
            <a class="btn btn--gold" href="#contact" data-contact>Start a project</a>
            <button type="button" class="btn btn--ghost" data-free>Explore on your own</button>
          </div>
        </div>
        <div class="tour__keys">
          <button type="button" data-prev>Back</button>
          <button type="button" data-play>Pause</button>
          <button type="button" data-next>Next</button>
          <small>Illustrative model</small>
        </div>
      </div>`;
    document.body.append(root);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button, a');
      if (!b) return;
      if ('close' in b.dataset) close();
      else if ('prev' in b.dataset) go(Math.max(0, index - 1));
      else if ('next' in b.dataset) go(Math.min(STOPS.length - 1, index + 1));
      else if ('contact' in b.dataset) close(false); // the page's own link handler does the scrolling
      else if ('free' in b.dataset) {
        close(false);
        explore(opener);
      } else if ('play' in b.dataset) {
        if (!playing && clip.progress() === 1) go(0);
        else setPlaying(!playing);
      }
    });
    track('3D tour started');
    go(0, true);
    $('[data-play]').focus({ preventScroll: true });
  }

  window.addEventListener('keydown', (e) => {
    if (!root) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' && index < STOPS.length - 1) go(index + 1);
    else if (e.key === 'ArrowLeft' && index > 0) go(index - 1);
    else if (e.key === 'Tab') {
      const keys = [...root.querySelectorAll('button, a')].filter((b) => !b.disabled && b.offsetParent);
      const edge = e.shiftKey ? keys[0] : keys.at(-1);
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? keys.at(-1) : keys[0]).focus();
      }
    }
  });

  document.querySelectorAll('.explore-open').forEach((free) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--gold explore-open';
    b.textContent = 'Take the 3D tour';
    b.addEventListener('click', () => open(b).catch((err) => console.error('Tour failed', err)));
    free.before(b);
    free.classList.replace('btn--gold', 'btn--ghost');
  });
}
