import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { initExplore } from './ui/explore.js';
import { initBeacon } from './ui/beacon.js';
import { initCopy, initCursor, initEnquiry, initNav } from './ui/chrome.js';
import { lightboxHooks } from './ui/lightbox.js';
import { initMap } from './ui/map.js';
import { CHAPTERS } from './scene/config.js';
import { initProjects } from './ui/projects.js';
import { initReveals } from './ui/reveal.js';
import { initTour } from './ui/tour.js';
import { initStats } from './ui/stats.js';
import { initStory } from './ui/story.js';

gsap.registerPlugin(ScrollTrigger);

const flat = document.documentElement.classList.contains('no3d');
const story = document.getElementById('story');
const closing = document.getElementById('closing');
const preloader = document.getElementById('preloader');

document.getElementById('year').textContent = new Date().getFullYear();

const lenis = flat ? null : new Lenis({ lerp: 0.11, wheelMultiplier: 0.9, touchMultiplier: 1.2 });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Where to stop: a section comes up behind the menu bar, so nothing of the one before it shows and
// the bar takes the right colour. Anything smaller stops just below the bar.
const landing = (target) => {
  const nav = document.getElementById('nav');
  const gap = target.matches('main > section') ? 30 : nav.offsetTop + nav.offsetHeight + 14;
  return Math.max(0, target.getBoundingClientRect().top + window.scrollY - gap);
};
const scrollTo = (target) => {
  const top = target === 0 ? 0 : landing(target);
  if (lenis) lenis.scrollTo(top, { duration: 1.6 });
  else window.scrollTo(0, top);
};

const lock = (on) => {
  if (lenis) on ? lenis.stop() : lenis.start();
  document.body.style.overflow = on ? 'hidden' : '';
};
lightboxHooks(lock);

function detectTier() {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const forced = new URLSearchParams(location.search).get('tier');
  if (forced) return forced;
  if (coarse) return cores >= 8 && memory >= 6 ? 'mid' : 'low';
  return cores >= 6 ? 'high' : 'mid';
}

function heroEntrance(duration = 1.5) {
  return gsap
    .timeline()
    .from('.hero__title .line > span', { yPercent: 115, duration, ease: 'power4.out', stagger: 0.09 }, 0)
    .from('.hero .tag, .hero__lead, .hero__cta, .trust', { opacity: 0, y: 18, duration: 0.9, stagger: 0.1 }, duration * 0.45)
    .from('.nav', { yPercent: -100, duration: 0.9, ease: 'power3.out' }, 0.25)
    .from('.scrollcue', { opacity: 0, duration: 0.8 }, duration * 0.7);
}

// Someone moving around the site has already seen the loading screen, so it steps aside quickly
function seenLoader() {
  try {
    const seen = sessionStorage.getItem('loaded') || (document.referrer && new URL(document.referrer).origin === location.origin);
    sessionStorage.setItem('loaded', '1');
    return Boolean(seen);
  } catch {
    return false;
  }
}

async function boot3D() {
  const quick = seenLoader();
  const text = document.getElementById('preloader-text');
  const pct = document.getElementById('preloader-pct');
  const meter = { v: 0 };
  const showMeter = () => {
    pct.textContent = `${Math.round(meter.v)}%`;
  };
  const crawl = gsap.to(meter, { v: 88, duration: 1.8, ease: 'power2.out', onUpdate: showMeter });
  lock(true);

  const startedAtTop = window.scrollY < 40;
  const [{ createStage }] = await Promise.all([
    import('./scene/stage.js'),
    new Promise((r) => setTimeout(r, quick ? 0 : 1300)),
  ]);

  text.textContent = 'Raising the frames';
  await new Promise((r) => requestAnimationFrame(r));

  const stage = createStage(document.getElementById('stage'), { tier: detectTier() });
  const overlay = initStory(stage, { section: story, closing });
  initTour(stage, lock, initExplore(stage, lock));

  // Line / Plane / Volume jump to the start of each act
  [0.08, 0.345, 0.6].forEach((p, i) => {
    const act = document.querySelector(`.hud__act[data-act="${i + 1}"]`);
    const go = () => {
      const top = story.offsetTop + p * (story.offsetHeight - window.innerHeight);
      if (lenis) lenis.scrollTo(top, { duration: 1.6 });
      else window.scrollTo(0, top);
    };
    act.tabIndex = 0;
    act.setAttribute('role', 'button');
    act.addEventListener('click', go);
    act.addEventListener('keydown', (e) => e.key === 'Enter' && go());
  });
  if (import.meta.env.DEV) window.__stage = stage;

  document.fonts?.ready.then(() => stage.fontsReady());

  // On touch screens the browser bars change the height mid-scroll; only a real rotation should resize
  const touch = window.matchMedia('(pointer: coarse)').matches;
  let width = window.innerWidth;
  window.addEventListener('resize', () => {
    if (!touch || window.innerWidth !== width) stage.resize();
    width = window.innerWidth;
  });
  window.addEventListener('pointermove', (e) => {
    stage.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  }, { passive: true });

  // Rendering stops whenever the 3D canvas is fully covered by page content
  const live = new Set();
  new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target)));
    if (live.size) stage.start();
    else stage.stop();
  }, { rootMargin: '12% 0px' }).observe(story);
  new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target)));
    if (live.size) stage.start();
    else stage.stop();
  }, { rootMargin: '12% 0px' }).observe(closing);

  stage.setIntro(startedAtTop ? 0 : 1);
  stage.start();

  crawl.kill();
  await gsap.to(meter, { v: 100, duration: quick ? 0.1 : 0.3, onUpdate: showMeter });
  text.textContent = 'Ready';

  const intro = { t: 0 };
  gsap.to(preloader, {
    autoAlpha: 0,
    duration: quick ? 0.35 : 0.7,
    ease: 'power2.inOut',
    onComplete: () => preloader.remove(),
  });

  if (startedAtTop) {
    gsap.to(intro, {
      t: 1,
      duration: 2.4,
      delay: 0.15,
      ease: 'power2.inOut',
      onUpdate: () => stage.setIntro(intro.t),
    });
    heroEntrance().eventCallback('onComplete', () => overlay.introDone());
  } else {
    overlay.introDone();
  }
  lock(false);
}

initNav(scrollTo, lock);
initEnquiry();
initCopy();
initStats();

// Each service opens its own stage of the 3D story (the buttons are hidden where there is no 3D)
document.querySelectorAll('[data-stage]').forEach((b) => {
  b.addEventListener('click', () => {
    const { range } = CHAPTERS.find((c) => c.id === b.dataset.stage);
    const p = (range[0] + range[1]) / 2;
    const top = story.offsetTop + p * (story.offsetHeight - window.innerHeight);
    if (lenis) lenis.scrollTo(top, { duration: 1.8 });
    else window.scrollTo(0, top);
  });
});
// Opening a list moves everything below it
document.getElementById('services').addEventListener('toggle', () => ScrollTrigger.refresh(), true);
initCursor();
if (!flat) initBeacon(document.querySelector('.offices address'));
initReveals();

document.getElementById('skip').addEventListener('click', () => scrollTo(document.getElementById('numbers')));

const projectsReady = initProjects((el) => scrollTo(el));
projectsReady.then(initMap).catch((err) => {
  console.error('Project map unavailable', err);
  document.getElementById('map').hidden = true;
});
projectsReady.catch((err) => {
  console.error('Could not load projects', err);
  // The plain list in the page stays if the data never arrived
  const wall = document.getElementById('wall');
  if (!wall.querySelector('.wall__list')) wall.innerHTML =
    '<p>Projects could not be loaded right now. Please call +91 94264 54454 for our full portfolio.</p>';
});

// Arriving from a service page at, say, /#services: the project wall above has just grown, so aim again
projectsReady.catch(() => {}).then(() => {
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (!target) return;
  requestAnimationFrame(() => window.scrollTo(0, landing(target)));
});

if (flat) {
  preloader.remove();
} else {
  boot3D().catch((err) => {
    // Never leave a visitor on the loading screen if WebGL fails at runtime
    console.error('3D scene failed, falling back to the static page', err);
    document.documentElement.classList.add('no3d');
    lock(false);
    preloader.remove();
    ScrollTrigger.refresh();
  });
}
