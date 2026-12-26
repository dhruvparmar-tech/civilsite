import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { track } from './stats.js';

gsap.registerPlugin(ScrollTrigger);

export function initNav(scrollTo, lock) {
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('nav-toggle');
  const sheet = document.getElementById('nav-sheet');

  ScrollTrigger.create({
    trigger: '#numbers',
    start: `top ${nav.offsetHeight}px`,
    end: 'max',
    onToggle: (self) => nav.classList.toggle('is-solid', self.isActive),
  });

  const line = document.getElementById('nav-progress');
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => line.style.setProperty('--read', self.progress.toFixed(4)),
  });

  // Light glass while a paper section is behind the bar. Read from the page itself on every
  // scroll, so it is right even just after a list opens and moves everything below it.
  const papers = [...document.querySelectorAll('.sheet--paper')];
  let asked = false;
  const tint = () => {
    asked = false;
    const y = nav.offsetTop + nav.offsetHeight / 2;
    const light = papers.some((p) => {
      const box = p.getBoundingClientRect();
      return box.top <= y && box.bottom > y;
    });
    nav.classList.toggle('is-light', light);
  };
  const ask = () => {
    if (asked) return;
    asked = true;
    requestAnimationFrame(tint);
  };
  window.addEventListener('scroll', ask, { passive: true });

  // Anything that changes the page's height also moves the points where effects start
  let settle = 0;
  new ResizeObserver(() => {
    ask();
    clearTimeout(settle);
    settle = setTimeout(() => ScrollTrigger.refresh(), 250);
  }).observe(document.querySelector('main'));

  // The phone contact bar takes over from the round button once the 3D story is behind
  new IntersectionObserver(([entry]) => {
    document.documentElement.classList.toggle('past-story', !entry.isIntersecting && entry.boundingClientRect.top < 0);
  }).observe(document.getElementById('story'));

  const closeSheet = () => {
    sheet.hidden = true;
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    lock(false);
  };
  toggle.addEventListener('click', () => {
    const open = sheet.hidden;
    sheet.hidden = !open;
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    lock(open);
  });

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href');
    const target = id === '#top' ? document.body : document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    closeSheet();
    const box = document.getElementById('lightbox');
    if (!box.hidden) document.getElementById('lb-close').click();
    scrollTo(id === '#top' ? 0 : target);
  });

  const links = [...nav.querySelectorAll('.nav__links a')];
  links.forEach((a) => {
    const section = document.querySelector(a.getAttribute('href'));
    if (!section) return;
    ScrollTrigger.create({
      trigger: section,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => a.setAttribute('aria-current', String(self.isActive)),
    });
  });
}

export function initEnquiry() {
  const form = document.getElementById('enquiry');
  const error = document.getElementById('enquiry-error');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const via = e.submitter?.dataset.via || 'whatsapp';
    const f = Object.fromEntries(new FormData(form).entries());
    const digits = (f.phone || '').replace(/\D/g, '');

    if (!f.name.trim()) return fail('Please enter your name.', 'f-name');
    if (digits.length < 10) return fail('Please enter a phone number with at least 10 digits.', 'f-phone');
    error.hidden = true;

    const lines = [
      'Hello Triparimaan, I would like to discuss a project.',
      `Name: ${f.name.trim()}`,
      `Phone: ${f.phone.trim()}`,
      f.type && `Project type: ${f.type}`,
      f.place.trim() && `Site location: ${f.place.trim()}`,
      f.area.trim() && `Approx. area: ${f.area.trim()} sq ft`,
      f.message.trim() && `Details: ${f.message.trim()}`,
    ].filter(Boolean);
    const body = encodeURIComponent(lines.join('\n'));

    track('Enquiry', { via, type: f.type || 'not chosen' });
    if (via === 'email') {
      const subject = encodeURIComponent(`Project enquiry from ${f.name.trim()}`);
      window.location.href = `mailto:rikesh.1304@gmail.com?subject=${subject}&body=${body}`;
    } else {
      window.open(`https://wa.me/919426454454?text=${body}`, '_blank', 'noopener');
    }
  });

  function fail(message, id) {
    error.textContent = message;
    error.hidden = false;
    document.getElementById(id).focus();
  }
}

export function initCopy() {
  const toast = document.getElementById('toast');
  let timer = 0;
  const say = (text) => {
    toast.textContent = text;
    toast.classList.add('is-on');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('is-on'), 2400);
  };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      say(`${b.dataset.what} copied`);
    } catch {
      say(b.dataset.copy.includes('\n') ? 'Could not copy on this browser' : `Could not copy. ${b.dataset.what}: ${b.dataset.copy}`);
    }
  });
}

export function initCursor() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const cursor = document.getElementById('cursor');
  const label = document.getElementById('cursor-text');
  const x = gsap.quickTo(cursor, 'x', { duration: 0.18, ease: 'power3' });
  const y = gsap.quickTo(cursor, 'y', { duration: 0.18, ease: 'power3' });

  window.addEventListener('pointermove', (e) => {
    x(e.clientX);
    y(e.clientY);
  }, { passive: true });

  // Buttons catch the light where the pointer is
  document.addEventListener('pointermove', (e) => {
    const b = e.target.closest?.('.btn');
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${e.clientX - r.left}px`);
    b.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });

  document.addEventListener('pointerover', (e) => {
    const hit = e.target.closest('a, button, [data-cursor]');
    cursor.classList.toggle('is-active', Boolean(hit));
    label.textContent = hit?.dataset.cursor || '';
  });
}
