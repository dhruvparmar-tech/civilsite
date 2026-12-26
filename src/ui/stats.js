// Counts useful actions, if visitor statistics are switched on (STATS_ID in site.config.js).
// No cookies, and nothing a visitor types is ever sent.
export function track(name, data) {
  try {
    window.umami?.track(name, data);
  } catch {
    // Statistics must never break the page
  }
}

export function initStats() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.href.startsWith('tel:')) track('Call');
    else if (a.href.startsWith('mailto:')) track('Email');
    else if (a.host === 'wa.me') track('WhatsApp', { from: a.closest('section, .lightbox')?.id || 'button' });
    else if (a.host === 'www.google.com') track('Directions');
  });
}
