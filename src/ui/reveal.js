import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function splitLines(el) {
  const parts = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = parts.map((p) => `<span class="rl"><span>${p.trim()}</span></span>`).join('');
  return el.querySelectorAll('.rl > span');
}

function countUp(el, to, suffix = '') {
  const v = { n: 0 };
  gsap.to(v, {
    n: to,
    duration: 1.6,
    ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    onUpdate: () => {
      el.textContent = `${Math.round(v.n)}${suffix}`;
    },
  });
}

function marquee(el) {
  const track = el.querySelector('.marquee__track');
  const original = track.innerHTML;
  track.innerHTML = original + original;
  track.querySelectorAll('span').forEach((s, i, all) => {
    if (i >= all.length / 2) s.setAttribute('aria-hidden', 'true');
  });
  const speed = Number(el.dataset.speed) || 40;
  const reverse = el.classList.contains('marquee--rev');
  const distance = () => track.scrollWidth / 2;
  const tween = gsap.fromTo(
    track,
    { x: reverse ? -distance() : 0 },
    { x: reverse ? 0 : -distance(), duration: distance() / speed, ease: 'none', repeat: -1 },
  );
  ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => (self.isActive ? tween.play() : tween.pause()),
  });
}

// One dot per person. Every card shows the whole team, with its own people lit.
function initCrew() {
  const crew = document.getElementById('crew');
  const roles = [...crew.querySelectorAll('li')];
  const total = roles.reduce((n, li) => n + Number(li.dataset.n), 0);
  let from = 0;
  roles.forEach((li) => {
    const n = Number(li.dataset.n);
    const dots = Array.from({ length: total }, (_, i) =>
      i >= from && i < from + n ? `<i class="on" style="--i:${i}"></i>` : '<i></i>',
    ).join('');
    li.insertAdjacentHTML('afterbegin', `<b>${String(n).padStart(2, '0')}</b>`);
    li.insertAdjacentHTML('beforeend', `<div class="dots" aria-hidden="true">${dots}</div>`);
    from += n;
  });
  new IntersectionObserver(([entry], seen) => {
    if (!entry.isIntersecting) return;
    crew.classList.add('is-in');
    seen.disconnect();
  }, { threshold: 0.2 }).observe(crew);
}

// The point nearest the middle of the screen is lit, and counted beside the headline
function initWhy() {
  const points = [...document.querySelectorAll('.why__list li')];
  const step = document.createElement('p');
  step.className = 'why__step';
  step.setAttribute('aria-hidden', 'true');
  step.innerHTML = `<b>01</b> / ${String(points.length).padStart(2, '0')}<span>${'<i></i>'.repeat(points.length)}</span>`;
  document.querySelector('.why__head .display').after(step);
  const bars = [...step.querySelectorAll('i')];
  const light = (n) => {
    points.forEach((li, i) => li.classList.toggle('is-active', i === n));
    bars.forEach((bar, i) => bar.classList.toggle('on', i <= n));
    step.querySelector('b').textContent = String(n + 1).padStart(2, '0');
  };
  light(0);
  const watch = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && light(points.indexOf(e.target))),
    { rootMargin: '-48% 0px -48% 0px' },
  );
  points.forEach((li) => watch.observe(li));
}

export function initReveals() {
  initCrew();
  initWhy();

  document.querySelectorAll('.marquee').forEach(marquee);

  document.querySelectorAll('[data-count]').forEach((el) => countUp(el, Number(el.dataset.count), el.dataset.suffix));

  const motion = gsap.matchMedia();
  motion.add('(prefers-reduced-motion: no-preference)', () => {
    document.querySelectorAll('.reveal-lines').forEach((el) => {
      const lines = splitLines(el);
      gsap.from(lines, {
        yPercent: 110,
        duration: 1.05,
        ease: 'power4.out',
        stagger: 0.09,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    });

    const groups = [
      ['.stat', '#numbers'],
      ['.founder', '.founders'],
      ['.matrix article', '.matrix'],
      ['.crew li', '.crew'],
    ];
    groups.forEach(([items, trigger]) => {
      gsap.from(items, {
        y: 30,
        opacity: 0,
        duration: 0.8,
        ease: 'power3.out',
        stagger: 0.05,
        clearProps: 'transform,opacity', // or the hover lift cannot work
        scrollTrigger: { trigger, start: 'top 84%', once: true },
      });
    });

    gsap.utils.toArray('.why__list li, .sheet__lead, .studio__text > *, .enquiry, .contact__info > *:not(.display)').forEach((el) => {
      gsap.from(el, {
        y: 26,
        opacity: 0,
        duration: 0.8,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });

    gsap.utils.toArray('.studio__photo, .why__photo').forEach((fig) => {
      gsap.fromTo(fig, { clipPath: 'inset(0 0 100% 0)' }, {
        clipPath: 'inset(0 0 0% 0)',
        duration: 1.2,
        ease: 'power3.inOut',
        scrollTrigger: { trigger: fig, start: 'top 84%', once: true },
      });
      gsap.fromTo(fig.querySelector('img'), { yPercent: -6, scale: 1.14 }, {
        yPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
  });
}
