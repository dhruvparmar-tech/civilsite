// 3D relief of the Mundra coast with a beacon at each project location.
// Real elevation and coastline (terrain.json). One scene unit is one kilometre.
import * as THREE from 'three';
import terrain from './terrain.json';

const GOLD = 0xf2b422;
const { bounds, nx, nz, metresPerStep, roads, coast } = terrain;
const midLat = ((bounds.n + bounds.s) / 2) * (Math.PI / 180);
const WIDTH = (bounds.e - bounds.w) * 111.32 * Math.cos(midLat);
const DEPTH = (bounds.n - bounds.s) * 110.9;
const LIFT = 0.02; // km of height per metre: the land is nearly flat, so relief is exaggerated 20x
const SEA = -0.14;
const FLOOR = -1.3;

const heights = Uint8Array.from(atob(terrain.heights), (c) => c.charCodeAt(0));
const cell = (i, j) => heights[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
const cellY = (i, j) => (cell(i, j) ? (cell(i, j) - 1) * metresPerStep * LIFT : SEA);

// u, v run 0-1 from the north-west corner
function ground(u, v) {
  const x = u * (nx - 1);
  const z = v * (nz - 1);
  const i = Math.floor(x);
  const j = Math.floor(z);
  const a = x - i;
  const b = z - j;
  return (cellY(i, j) * (1 - a) + cellY(i + 1, j) * a) * (1 - b) + (cellY(i, j + 1) * (1 - a) + cellY(i + 1, j + 1) * a) * b;
}
const at = (u, v, lift = 0) => new THREE.Vector3((u - 0.5) * WIDTH, Math.max(ground(u, v), 0) + lift, (v - 0.5) * DEPTH);

function buildLand() {
  const geo = new THREE.PlaneGeometry(WIDTH, DEPTH, nx - 1, nz - 1).rotateX(-Math.PI / 2);
  const land = new Float32Array(nx * nz);
  for (let k = 0; k < land.length; k++) {
    geo.attributes.position.setY(k, Math.max(0, cellY(k % nx, Math.floor(k / nx))));
    land[k] = heights[k] ? 1 : 0;
  }
  geo.setAttribute('land', new THREE.BufferAttribute(land, 1));
  // Shade first, then sink the sea, so the shoreline step does not cast a jagged edge
  geo.computeVertexNormals();
  for (let k = 0; k < land.length; k++) if (!land[k]) geo.attributes.position.setY(k, SEA);
  const mat = new THREE.ShaderMaterial({
    vertexShader: `
      attribute float land;
      varying float vLand; varying vec3 vPos; varying vec3 vN;
      void main() {
        vLand = land; vPos = position; vN = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float vLand; varying vec3 vPos; varying vec3 vN;
      float contour(float m, float gap, float px) {
        float d = abs(fract(m / gap - 0.5) - 0.5) * gap / max(fwidth(m), 1e-4);
        return 1.0 - smoothstep(px - 0.6, px + 0.6, d);
      }
      void main() {
        float metres = max(vPos.y, 0.0) / ${LIFT};
        float light = clamp(dot(normalize(vN), normalize(vec3(-0.6, 0.75, -0.35))), 0.0, 1.0);
        vec3 gold = vec3(0.95, 0.706, 0.133);
        vec3 soil = mix(vec3(0.125, 0.118, 0.106), vec3(0.33, 0.265, 0.14), smoothstep(0.0, 100.0, metres));
        soil *= 0.45 + light * 0.95;
        float lines = contour(metres + 0.25, 5.0, 0.4) * 0.3 + contour(metres + 0.25, 25.0, 0.9) * 0.45;
        soil = mix(soil, gold, lines * step(1.0, metres));
        float wave = abs(fract(vPos.z * 1.6) - 0.5) / max(fwidth(vPos.z * 1.6), 1e-4);
        vec3 sea = vec3(0.028, 0.032, 0.036) + gold * 0.07 * (1.0 - smoothstep(0.2, 1.2, wave));
        gl_FragColor = vec4(mix(sea, soil, smoothstep(0.4, 0.6, vLand)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, mat);
}

// Cut sides, so the land reads as a block model on a table
function buildSides() {
  const rim = [];
  for (let i = 0; i < nx; i++) rim.push([i, 0]);
  for (let j = 1; j < nz; j++) rim.push([nx - 1, j]);
  for (let i = nx - 2; i >= 0; i--) rim.push([i, nz - 1]);
  for (let j = nz - 2; j >= 0; j--) rim.push([0, j]);
  const top = rim.map(([i, j]) => new THREE.Vector3((i / (nx - 1) - 0.5) * WIDTH, cellY(i, j), (j / (nz - 1) - 0.5) * DEPTH));
  const pos = [];
  const index = [];
  top.forEach((p, k) => {
    pos.push(p.x, p.y, p.z, p.x, FLOOR, p.z);
    if (k) index.push(2 * k - 2, 2 * k, 2 * k - 1, 2 * k, 2 * k + 1, 2 * k - 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0b0b0c, side: THREE.DoubleSide })),
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(top), new THREE.LineBasicMaterial({ color: GOLD })),
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector3((x * WIDTH) / 2, FLOOR, (z * DEPTH) / 2))),
      new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.35 }),
    ),
  );
  return g;
}

function buildLines(paths, opacity) {
  const pts = [];
  paths.forEach((p) => {
    for (let k = 2; k < p.length; k += 2) {
      const u0 = p[k - 2] / 1000;
      const v0 = p[k - 1] / 1000;
      const u1 = p[k] / 1000;
      const v1 = p[k + 1] / 1000;
      // Short pieces, so lines follow the ground
      const n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) * 120);
      for (let s = 0; s < n; s++) {
        for (const t of [s / n, (s + 1) / n]) pts.push(at(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, 0.05));
      }
    }
  });
  return new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity }),
  );
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,226,140,1)');
  g.addColorStop(0.25, 'rgba(242,180,34,0.45)');
  g.addColorStop(1, 'rgba(242,180,34,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// towns: [{ name, lat, lon, value, active }]. onFrame gets screen positions for the HTML labels.
export function createMap(canvas, towns, { still = false, onFrame }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 200);
  scene.add(buildLand(), buildSides(), buildLines(roads, 0.3), buildLines(coast, 0.85));

  const glow = glowTexture();
  const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const beamGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 8).translate(0, 0.5, 0);
  const headGeo = new THREE.OctahedronGeometry(0.24);
  const ringGeo = new THREE.RingGeometry(0.34, 0.4, 48).rotateX(-Math.PI / 2);

  const pins = towns.map((town) => {
    const base = at((town.lon - bounds.w) / (bounds.e - bounds.w), (bounds.n - town.lat) / (bounds.n - bounds.s), 0.06);
    const height = 1.1 + Math.sqrt(town.value) * 0.42;
    const group = new THREE.Group();
    group.position.copy(base);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: GOLD, opacity: 0.75, ...additive }));
    beam.scale.y = height;
    const head = new THREE.Mesh(headGeo, new THREE.MeshBasicMaterial({ color: GOLD }));
    head.position.y = height;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, ...additive }));
    halo.position.y = height;
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, opacity: 0.6, ...additive }));
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: GOLD, ...additive }));
    const pulse = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: GOLD, ...additive }));
    pulse.visible = town.active && !still;
    // Drawn over the relief, so a rise in the ground never cuts a ring in half
    [spot, ring, pulse].forEach((m) => (m.material.depthTest = false));
    group.add(spot, ring, pulse, beam, head, halo);
    scene.add(group);
    return { name: town.name, base, top: base.clone().setY(base.y + height + 0.35), head, halo, beam, pulse, heat: 0 };
  });

  const centre = new THREE.Vector3();
  pins.forEach((p) => centre.add(p.base));
  centre.divideScalar(pins.length || 1).setY(0).add(new THREE.Vector3(0.4, 0, 1.6));

  const view = { yaw: 0.42, pitch: 0.72, zoom: 1, target: centre.clone() };
  const goal = { yaw: 0.42, pitch: 0.72, zoom: 1, target: centre.clone() };
  let selected = null;
  let hovered = null;
  let raf = 0;
  let last = 0;
  let calm = false;
  let sway = 0;
  let w = 0;
  let h = 0;

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const v = new THREE.Vector3();
  const project = (p) => {
    v.copy(p).project(camera);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!w || !h) return;
    const t = now / 1000;
    const dt = Math.min(0.05, t - last);
    last = t;
    const k = still ? 1 : 1 - Math.exp(-dt * 5);
    // Holds still under the pointer, so a beacon never slides away from a click
    if (!calm && !still) sway += dt;
    const drift = selected ? 0 : Math.sin(sway * 0.18) * 0.14;
    view.yaw += (goal.yaw + drift - view.yaw) * k;
    view.pitch += (goal.pitch - view.pitch) * k;
    view.zoom += (goal.zoom - view.zoom) * k;
    view.target.lerp(goal.target, k);
    // Narrow screens stand further back so every pin stays in frame
    const dist = Math.max(39, 35 / camera.aspect) * view.zoom;
    camera.position.set(
      view.target.x + Math.sin(view.yaw) * Math.cos(view.pitch) * dist,
      view.target.y + Math.sin(view.pitch) * dist,
      view.target.z + Math.cos(view.yaw) * Math.cos(view.pitch) * dist,
    );
    camera.lookAt(view.target);
    camera.updateMatrixWorld();

    pins.forEach((p, i) => {
      const hot = p.name === hovered || p.name === selected;
      p.heat += ((hot ? 1 : 0) - p.heat) * k;
      const dim = selected && p.name !== selected ? 0.45 : 1;
      p.head.scale.setScalar(1 + p.heat * 0.6);
      p.head.rotation.y = still ? 0 : t * 0.8 + i;
      p.halo.scale.setScalar(1.7 + p.heat * 1.8);
      p.halo.material.opacity = (0.65 + p.heat * 0.35) * dim;
      p.beam.material.opacity = (0.55 + p.heat * 0.45) * dim;
      const wave = (t * 0.45 + i * 0.23) % 1;
      p.pulse.scale.setScalar(1 + wave * 2.4);
      p.pulse.material.opacity = (1 - wave) * 0.8;
    });
    renderer.render(scene, camera);
    onFrame(pins.map((p) => ({ name: p.name, ...project(p.top) })), view.yaw);
  }

  resize();
  return {
    resize,
    start() {
      if (raf) return;
      last = performance.now() / 1000;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    orbit(dx, dy) {
      goal.yaw = THREE.MathUtils.clamp(goal.yaw - dx * 0.005, -1.1, 1.5);
      goal.pitch = THREE.MathUtils.clamp(goal.pitch + dy * 0.004, 0.38, 1.25);
    },
    hold(on) {
      calm = on;
    },
    hover(name) {
      hovered = name;
    },
    select(name) {
      selected = name;
      const pin = pins.find((p) => p.name === name);
      goal.target.copy(pin ? pin.base.clone().setY(pin.base.y + 1.2) : centre);
      goal.zoom = pin ? 0.6 : 1;
    },
    // Nearest beacon to a point on the canvas, measured to the whole beam
    pick(x, y) {
      let best = null;
      let near = 22;
      pins.forEach((p) => {
        const a = project(p.base);
        const b = project(p.top);
        const len = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
        const s = THREE.MathUtils.clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / len, 0, 1);
        const d = Math.hypot(a.x + (b.x - a.x) * s - x, a.y + (b.y - a.y) * s - y);
        if (d < near) {
          near = d;
          best = p.name;
        }
      });
      return best;
    },
  };
}
