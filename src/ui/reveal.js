import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const HAT =
  '<svg viewBox="0 0 22 16" aria-hidden="true"><path d="M1 13h20v2H1zM3 12a8 8 0 0 1 16 0zM9.6 3h2.8v5H9.6z"/></svg>';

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

export function initReveals() {
  document.getElementById('crew').querySelectorAll('li').forEach((li) => {
    const n = Number(li.dataset.n);
    li.insertAdjacentHTML('afterbegin', `<b>${String(n).padStart(2, '0')}</b>`);
    li.insertAdjacentHTML('beforeend', `<div class="hats" aria-hidden="true">${HAT.repeat(n)}</div>`);
  });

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
        scrollTrigger: { trigger, start: 'top 84%', once: true },
      });
    });

    gsap.utils.toArray('.why__list li, .sheet__lead, .studio__text > *, .enquiry, .contact__info > *:not(.display)').forEach((el) => {
      gsap.from(el, {
        y: 26,
        opacity: 0,
        duration: 0.8,
        ease: 'power3.out',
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
