import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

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

  const closeSheet = () => {
    sheet.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    lock(false);
  };
  toggle.addEventListener('click', () => {
    const open = sheet.hidden;
    sheet.hidden = !open;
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
      `Project type: ${f.type}`,
      f.place.trim() && `Site location: ${f.place.trim()}`,
      f.message.trim() && `Details: ${f.message.trim()}`,
    ].filter(Boolean);
    const body = encodeURIComponent(lines.join('\n'));

    if (via === 'email') {
      const subject = encodeURIComponent(`Project enquiry from ${f.name.trim()}`);
      window.location.href = `mailto:triparimaan@gmail.com?subject=${subject}&body=${body}`;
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

export function initWhatsApp() {
  const wa = document.getElementById('wa');
  // One gentle prompt, once the visitor has had a moment on the page
  setTimeout(() => {
    wa.classList.add('is-tipping');
    setTimeout(() => wa.classList.remove('is-tipping'), 5000);
  }, 9000);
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

  document.addEventListener('pointerover', (e) => {
    const hit = e.target.closest('a, button, [data-cursor]');
    cursor.classList.toggle('is-active', Boolean(hit));
    label.textContent = hit?.dataset.cursor || '';
  });
}
