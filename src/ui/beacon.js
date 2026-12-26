// Small gold wireframe map pin for the contact card. Loads and renders only while on screen.
export function initBeacon(host) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'display:block;width:160px;height:160px;margin-bottom:8px';
  host.prepend(canvas);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let draw = null;
  let loading = false;
  let visible = false;
  let raf = 0;

  const loop = (t) => {
    draw(still ? 0 : t / 1000);
    if (visible && !still) raf = requestAnimationFrame(loop);
  };

  new IntersectionObserver(async ([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(raf);
    if (!visible || loading) return;
    if (!draw) {
      loading = true;
      try {
        const { createBeacon } = await import('../scene/beacon.js');
        draw = createBeacon(canvas);
      } catch (err) {
        console.error('Beacon unavailable', err);
        canvas.remove();
        return;
      }
      loading = false;
    }
    if (visible) raf = requestAnimationFrame(loop);
  }).observe(canvas);
}
