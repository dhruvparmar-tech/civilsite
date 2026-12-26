import * as THREE from 'three';
import { COLORS, TL } from './config.js';
import {
  DOOR_FRONT, DOOR_GABLE, DOOR_REAR, endG, farD, GRID, LENGTH, OUTLINE, P, RIDGE_D, roofH, S, SKEW,
} from './plan.js';
import { MONITOR, monitorH } from './structure.js';
import { box, InstanceAnim, instanced, merge, outCubic, random, seg, smooth, staggered } from './util.js';

function blockTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rand = random(5);
  ctx.fillStyle = '#6f6b63';
  ctx.fillRect(0, 0, 128, 256);
  for (let row = 0; row < 16; row++) {
    for (let col = -1; col < 3; col++) {
      const v = 150 + rand() * 30;
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
      ctx.fillRect(col * 64 + (row % 2 ? 32 : 0) + 1, row * 16 + 1, 62, 14);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 6;
  return t;
}

export function logoShapes() {
  const left = [
    [[0, 0], [562, 0], [562, 68], [69, 68], [69, 137], [0, 137]],
    [[0, 207], [69, 207], [69, 276], [485, 276], [485, 704], [416, 704], [416, 344], [0, 344]],
    [[417, 772], [486, 772], [486, 1129], [562, 1129], [562, 1198], [417, 1198]],
  ];
  const size = 1197;
  const shapes = [];
  left.forEach((poly) => {
    [false, true].forEach((mirror) => {
      const pts = poly.map(([x, y]) => new THREE.Vector2((mirror ? size - x : x) / size - 0.5, 0.5 - y / size));
      shapes.push(new THREE.Shape(pts));
    });
  });
  return shapes;
}

// A flat panel lying across the roof between two distances at one position along the length
function roofPanel(dummy, g, d0, d1, lift, width) {
  const a = P(g, d0, roofH(d0) + lift);
  const b = P(g, d1, roofH(d1) + lift);
  dummy.position.copy(a).add(b).multiplyScalar(0.5);
  dummy.rotation.set(0, 0, Math.atan2(b.y - a.y, b.x - a.x));
  dummy.scale.set(a.distanceTo(b), 1, width * S);
}

export function createEnvelope(renderer, tier) {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const rand = random(11);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const std = (color, roughness = 0.55, metalness = 0.2, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  // Instances that rise or drop into place one after another
  const set = (list, material, place, window = 0.12, cast = true) => {
    const mesh = instanced(unit, material, list.length, { cast });
    group.add(mesh);
    const anim = new InstanceAnim(mesh, list.length, (i, t) => {
      const k = outCubic(staggered(t, i, list.length, window));
      place(list[i], k);
      if (k <= 0) dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    return { mesh, anim };
  };

  // The far end wall is angled: roof strips run past it and are cut along its line (0.4 m overhang)
  const endCut = new THREE.Plane().setFromNormalAndCoplanarPoint(
    new THREE.Vector3(SKEW, 0, 1).normalize(),
    P(LENGTH + 0.4, 0, 0),
  );
  const cut = { clippingPlanes: [endCut], clipShadows: true };

  // Roof sheets and insulation in 1 m strips on both slopes
  const sheets = [];
  for (let g = 0.5; g < LENGTH + 1; g += 1) {
    const slant = (LENGTH - g + 1) / SKEW;
    const near = [-0.5, Math.min(RIDGE_D - MONITOR.half, slant)];
    const from = g < GRID[4] ? 57.9 : farD(g) + 0.4;
    const far = [RIDGE_D + MONITOR.half, Math.min(from, slant)];
    [near, far].forEach(([d0, d1], side) => {
      if (d1 - d0 > 0.3) sheets.push({ g, d0, d1, side, order: g + side * 14, tint: 0.95 + rand() * 0.08 });
    });
  }
  sheets.sort((a, b) => a.order - b.order);
  const sheetSet = set(sheets, std(0xffffff, 0.45, 0.4, cut), (s, k) => {
    roofPanel(dummy, s.g, s.d0, s.d1, 0.78 + (1 - k) * 8, 1.02);
    dummy.scale.y = 0.05;
  });
  const ribSet = set(sheets, std(0xc3ccd4, 0.45, 0.4, cut), (s, k) => {
    roofPanel(dummy, s.g, s.d0, s.d1, 0.86 + (1 - k) * 8, 0.12);
    dummy.scale.y = 0.05;
  }, 0.12, false);
  const liner = set(sheets, std(0xc2ccd6, 0.5, 0.35, { emissive: 0x41464d, ...cut }), (s, k) => {
    roofPanel(dummy, s.g, s.d0, s.d1, 0.68 + (1 - k) * 8, 0.94);
    dummy.scale.y = 0.02;
  }, 0.12, false);
  const roofColor = new THREE.Color(COLORS.roof);
  const tinted = new THREE.Color();
  sheets.forEach((s, i) => sheetSet.mesh.setColorAt(i, tinted.copy(roofColor).multiplyScalar(s.tint)));

  // Polycarbonate skylights, one per bay in each row of the roof sheet plan
  const lights = [];
  GRID.slice(0, -1).forEach((a, i) => {
    const g = (a + GRID[i + 1]) / 2;
    [-19.6, -9.3, 9.3, 19.6, 29, 39].forEach((off) => {
      const d = RIDGE_D + off;
      const limit = Math.min(g < GRID[4] ? 57.4 : farD(g), (LENGTH - g) * 9.75);
      if (d + 2 < limit) lights.push({ g, d });
    });
  });
  const skyIn = set(lights, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.3, 1.32), toneMapped: false }), (l, k) => {
    roofPanel(dummy, l.g, l.d - 1.6, l.d + 1.6, 0.65 + (1 - k) * 8, 1.1);
    dummy.scale.y = 0.02;
  }, 0.1, false);
  const skyOut = set(lights, std(0xbfd3dc, 0.2, 0.3), (l, k) => {
    roofPanel(dummy, l.g, l.d - 1.6, l.d + 1.6, 0.92 + (1 - k) * 8, 1.1);
    dummy.scale.y = 0.02;
  }, 0.1, false);

  // Walls in 2 m strips following the outline; heights follow the roof, so gables come free
  const strips = [];
  OUTLINE.forEach(([g0, d0], e) => {
    const [g1, d1] = OUTLINE[(e + 1) % OUTLINE.length];
    const a = P(g0, d0, 0);
    const b = P(g1, d1, 0);
    const n = Math.max(1, Math.round(a.distanceTo(b) / (2 * S)));
    const w = a.distanceTo(b) / n;
    // The outline is walked one way round, so this normal always points out of the building
    const nx = -(b.z - a.z) / a.distanceTo(b);
    const nz = (b.x - a.x) / a.distanceTo(b);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const p = a.clone().lerp(b, t);
      const g = g0 + (g1 - g0) * t;
      const d = d0 + (d1 - d0) * t;
      const door =
        (e === 0 && DOOR_FRONT.some((q) => Math.abs(q - g) < 2.4)) ||
        (e === 5 && DOOR_GABLE.some((q) => Math.abs(q - d) < 2.4)) ||
        (e === 2 && DOOR_REAR.some((q) => Math.abs(q - g) < 2.4));
      strips.push({ x: p.x, z: p.z, w, g, d, e, door, top: roofH(d) + 0.6, nx, nz });
    }
  });

  const band = (material, list, lo, hi, off, thick, window = 0.14) =>
    set(list, material, (s, k) => {
      const y1 = (typeof hi === 'function' ? hi(s) : hi) * S;
      const h = y1 - lo * S;
      dummy.position.set(s.x + s.nx * off, lo * S + (h * k) / 2, s.z + s.nz * off);
      dummy.rotation.set(0, Math.atan2(s.nx, s.nz), 0);
      dummy.scale.set(s.w * 1.02, Math.max(0.001, h * k), thick);
    }, window);

  const blockTex = blockTexture();
  blockTex.repeat.set(0.5, 1);
  const blocks = band(std(0xf2f0ea, 0.9, 0, { map: blockTex }), strips.filter((s) => !s.door), 0, 3.5, 0, 0.24);
  const white = std(0xe4e5e2, 0.5, 0.2);
  const dark = std(0x687482, 0.5, 0.35);
  const mid = band(white, strips.filter((s) => !s.door), 3.5, 9.1, 0.12, 0.1);
  const over = band(white, strips.filter((s) => s.door), 4.5, 9.1, 0.12, 0.1);
  const louvres = [9.25, 9.6, 9.95].map((h) => band(std(0xf4f5f3, 0.4, 0.2), strips, h - 0.1, h + 0.1, 0.22, 0.14));
  const upper = band(dark, strips, 10.1, (s) => s.top, 0.14, 0.1);
  const ribs = band(std(0x596472, 0.5, 0.35), strips, 10.1, (s) => s.top, 0.2, 0.03);
  ribs.mesh.geometry = box(0.1, 1, 1);
  const shutters = band(std(0x4d5156, 0.55, 0.4, { emissive: new THREE.Color(1.5, 0.95, 0.42), emissiveIntensity: 0 }),
    strips.filter((s) => s.door), 0, 4.5, -0.03, 0.08);
  const wallSets = [blocks, mid, over, shutters, ...louvres, upper, ribs];

  // Everything that goes on last: trim, ridge ventilator, canopies, office front
  const trim = std(0x5a646f, 0.5, 0.4);
  const block = (parent, mat, g0, g1, d0, d1, h0, h1) => {
    const a = P(g0, d0, h0);
    const b = P(g1, d1, h1);
    const m = new THREE.Mesh(box(Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(b.z - a.z)), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Ridge ventilator, closing from the office end to the far end
  const cap = new THREE.Group();
  const capMat = std(0xe9edf0, 0.4, 0.35);
  const z0 = P(2, RIDGE_D, 0).z;
  cap.position.z = z0;
  const run = [2, endG(RIDGE_D) - 3];
  block(cap, capMat, run[0], run[1], RIDGE_D - 2.3, RIDGE_D + 2.3, monitorH + 0.05, monitorH + MONITOR.cap);
  block(cap, capMat, run[0], run[1], RIDGE_D - 1.5, RIDGE_D + 1.5, monitorH + MONITOR.cap, monitorH + MONITOR.cap + 0.3);
  [-1.75, 1.75].forEach((o) => block(cap, trim, run[0], run[1], RIDGE_D + o - 0.06, RIDGE_D + o + 0.06, roofH(RIDGE_D + o) + 0.8, roofH(RIDGE_D + o) + 1.15));
  cap.children.forEach((m) => (m.position.z -= z0));
  group.add(cap);

  const canopies = new THREE.Group();
  const canopyMat = std(0x76818d, 0.45, 0.45);
  block(canopies, canopyMat, GRID[4], LENGTH, -3.2, 0.1, 5.5, 5.75);
  block(canopies, canopyMat, -3.2, 0.1, 12.9, 53.1, 5.5, 5.75);
  block(canopies, canopyMat, -2.6, 0.1, -0.2, 12.9, 8.1, 8.4);
  group.add(canopies);

  const fascia = new THREE.Group();
  // Gutters along both eaves
  block(fascia, trim, 0, LENGTH, -0.75, -0.2, 13.35, 13.95);
  const gutter = (g0, d0, g1, d1) => {
    const a = P(g0, d0, roofH(d0) + 0.55);
    const b = P(g1, d1, roofH(d1) + 0.55);
    const m = new THREE.Mesh(box(0.3, 0.3, a.distanceTo(b)), trim);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.lookAt(b);
    fascia.add(m);
  };
  OUTLINE.forEach(([g, d], i) => {
    if (i) gutter(g, d, ...OUTLINE[(i + 1) % OUTLINE.length]);
  });
  gutter(0, RIDGE_D, 0, 0);

  // Office front: brick piers with tall glazing on the road side of the admin block
  const brick = std(0x9a6e55, 0.85, 0);
  const glass = std(0x2c4252, 0.12, 0.7, { emissive: new THREE.Color(1.6, 1.0, 0.45), emissiveIntensity: 0 });
  block(fascia, brick, 3, 27, -0.9, 0, 0, 9.6);
  for (let i = 0; i < 6; i++) {
    const g = 5 + i * 3.6;
    block(fascia, glass, g, g + 2.2, -1.02, -0.9, 0.9, 4);
    block(fascia, glass, g, g + 2.2, -1.02, -0.9, 4.7, 9);
  }
  block(fascia, dark, 1.4, 28.8, -2.2, 0.1, 9.6, 10.05);
  block(fascia, dark, 0.2, 3, -0.8, 0.1, 0, 9.6);
  // Entrance annex at the corner
  block(fascia, white, -4, 1, -0.6, 8, 0, 4.6);
  block(fascia, dark, -4.8, 1, -1.2, 8.5, 4.6, 5);
  block(fascia, glass, -4.1, -4, 1.5, 4, 0, 3);
  block(fascia, glass, -4.1, -4, 5.2, 6.4, 1.4, 3);
  // Dock bumpers with the yellow end markers
  const yellow = std(0xf0ae1a, 0.6, 0.1);
  DOOR_FRONT.forEach((g) => {
    [-3.1, 2.5].forEach((o) => block(fascia, yellow, g + o, g + o + 0.6, -0.9, -0.1, 0, 1.2));
  });
  group.add(fascia);

  // Studio mark on the office-end gable, lit at dusk
  const logoMat = std(COLORS.gold, 0.34, 0.7, { emissive: new THREE.Color(1.0, 0.62, 0.08), emissiveIntensity: 0 });
  const logoGeo = merge(
    logoShapes().map((s) => new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 1 })),
  );
  const logo = new THREE.Mesh(logoGeo, logoMat);
  logo.scale.set(2.6, 2.6, 1.4);
  logo.position.copy(P(-0.5, RIDGE_D, 12.7));
  group.add(logo);

  const anchors = { logo: logo.position.clone() };

  return {
    group,
    anchors,
    update(p) {
      const rt = seg(p, TL.roof);
      [sheetSet, ribSet, liner, skyIn, skyOut].forEach((q) => q.anim.update(rt));

      const ct = smooth(seg(p, [TL.roof[0] + 0.02, TL.roof[1] + 0.008]));
      cap.visible = ct > 0;
      cap.scale.z = Math.max(0.001, ct);

      const wt = seg(p, TL.walls);
      blocks.anim.update(seg(wt, [0, 0.55]));
      [mid, over, shutters].forEach((q) => q.anim.update(seg(wt, [0.25, 0.75])));
      [...louvres, upper, ribs].forEach((q) => q.anim.update(seg(wt, [0.5, 1])));
      wallSets.forEach((q) => (q.mesh.visible = wt > 0));

      const f = outCubic(seg(p, TL.fascia));
      fascia.visible = f > 0;
      fascia.scale.y = Math.max(0.001, f);
      logo.visible = f > 0.95;

      const c = outCubic(seg(p, TL.canopy));
      canopies.visible = c > 0;
      canopies.scale.y = 1;
      canopies.position.y = (1 - c) * 6;

      const dusk = smooth(seg(p, [TL.dusk[0] + 0.02, TL.dusk[1]]));
      shutters.mesh.material.emissiveIntensity = dusk * 0.7;
      glass.emissiveIntensity = dusk * 1.1;
      logoMat.emissiveIntensity = dusk * 2.4;
    },
  };
}
