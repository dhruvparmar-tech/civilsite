import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { initCursor, initEnquiry, initNav, initWhatsApp } from './ui/chrome.js';
import { lightboxHooks } from './ui/lightbox.js';
import { initProjects } from './ui/projects.js';
import { initReveals } from './ui/reveal.js';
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

const scrollTo = (target) => {
  const offset = target === 0 ? 0 : -document.getElementById('nav').offsetHeight + 1;
  if (lenis) lenis.scrollTo(target, { offset, duration: 1.6 });
  else if (target === 0) window.scrollTo(0, 0);
  else target.scrollIntoView();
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
    .from('.hero .tag, .hero__lead, .hero__cta', { opacity: 0, y: 18, duration: 0.9, stagger: 0.1 }, duration * 0.45)
    .from('.nav', { yPercent: -100, duration: 0.9, ease: 'power3.out' }, 0.25)
    .from('.scrollcue', { opacity: 0, duration: 0.8 }, duration * 0.7);
}

async function boot3D() {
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
    new Promise((r) => setTimeout(r, 1300)),
  ]);

  text.textContent = 'Raising the frames';
  await new Promise((r) => requestAnimationFrame(r));

  const stage = createStage(document.getElementById('stage'), { tier: detectTier() });
  const overlay = initStory(stage, { section: story, closing });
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
  await gsap.to(meter, { v: 100, duration: 0.3, onUpdate: showMeter });
  text.textContent = 'Ready';

  const intro = { t: 0 };
  gsap.to(preloader, {
    autoAlpha: 0,
    duration: 0.7,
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
initWhatsApp();
initCursor();
initReveals();

document.getElementById('skip').addEventListener('click', () => scrollTo(document.getElementById('numbers')));

initProjects().catch((err) => {
  console.error('Could not load projects', err);
  document.getElementById('wall').innerHTML =
    '<p>Projects could not be loaded right now. Please call +91 94264 54454 for our full portfolio.</p>';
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
