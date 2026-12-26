import './explore.css';

const VIEWS = {
  'Aerial': [[86, 72, 112], [0, 0, 0]],
  'Street elevation': [[150, 16, 8], [0, 6, 0]],
  'Inside': [[17, 3, 20], [4, 6.5, -34]],
  'Mezzanine': [[-6, 11, 10], [-10, 8, -30]],
  'Admin G+2': [[64, 16, 98], [17, 6, 60]],
};

export function initExplore(stage, lock) {
  let panel = null;
  let api = null;
  let opener = null;
  let busy = false;

  const close = () => {
    if (!panel) return;
    api.exit();
    panel.remove();
    panel = null;
    document.documentElement.classList.remove('exploring');
    lock(false);
    opener.focus({ preventScroll: true });
  };

  async function open(button) {
    if (panel || busy) return;
    busy = true;
    try {
      api = await stage.explore();
    } finally {
      busy = false;
    }
    opener = button;
    lock(true);
    document.documentElement.classList.add('exploring');
    panel = document.createElement('div');
    panel.className = 'explore';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Explore the warehouse in 3D');
    panel.innerHTML = `
      <div class="explore__row">${Object.keys(VIEWS).map((v) => `<button data-view="${v}">${v}</button>`).join('')}</div>
      <div class="explore__row">
        <label><input type="checkbox" data-k="xray"> Hide roof and walls</label>
        <label><input type="checkbox" data-k="fea"> FEA stress overlay</label>
        <label>Day to dusk <input type="range" data-k="light" min="0" max="1" step="0.01" value="0.3"></label>
        <label>Section <select data-k="axis"><option value="">Off</option><option value="z">Vertical</option><option value="y">Horizontal</option></select></label>
        <input type="range" data-k="cut" aria-label="Section position" min="0" max="1" step="0.005" value="0.5" disabled>
        <button data-close>Close</button>
      </div>`;
    document.body.append(panel);
    const field = (k) => panel.querySelector(`[data-k="${k}"]`);
    panel.addEventListener('click', (e) => {
      const view = e.target.dataset.view;
      if (view) api.view(...VIEWS[view]);
      if ('close' in e.target.dataset) close();
    });
    panel.addEventListener('input', (e) => {
      const k = e.target.dataset.k;
      if (k === 'light') api.light(+e.target.value);
      else if (k === 'xray' || k === 'fea') api.layers(field('xray').checked, field('fea').checked);
      else {
        field('cut').disabled = !field('axis').value;
        api.slice(field('axis').value, +field('cut').value);
      }
    });
    api.view(...VIEWS.Aerial);
    api.light(0.3);
    panel.querySelector('[data-close]').focus();
  }

  const start = (b) => open(b).catch((err) => console.error('Explore failed', err));
  window.addEventListener('keydown', (e) => e.key === 'Escape' && close());
  document.querySelectorAll('[data-chapter="complete"], .closing__inner').forEach((host) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--gold explore-open';
    b.textContent = 'Explore in 3D';
    b.addEventListener('click', () => start(b));
    host.append(b);
  });
  return start;
}
