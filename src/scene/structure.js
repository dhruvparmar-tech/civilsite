import * as THREE from 'three';
import { B, DOCKS } from './config.js';
import { roundedPath } from './util.js';

export const columnLinesX = [-B.halfX, -B.halfX / 2, 0, B.halfX / 2, B.halfX];
export const frameZ = (i) => -B.halfZ + i * B.bay;
export const roofY = (x) => B.eave + B.rise * (1 - Math.abs(x) / B.halfX);
export const monitorEave = roofY(B.monitor.half) + B.monitor.height;

export const purlinStations = () => {
  const out = [];
  const inner = B.monitor.half + 0.2;
  [-1, 1].forEach((side) => {
    for (let j = 0; j <= 8; j++) {
      const x = side * (inner + ((B.halfX - 0.1 - inner) * j) / 8);
      out.push({ x, y: roofY(x) + 0.42 });
    }
    out.push({ x: side * (B.monitor.half + 0.2), y: monitorEave + 0.05 });
  });
  out.push({ x: 0, y: monitorEave + B.monitor.rise });
  return out;
};

const p3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Secondary steel as start/end members: side rails, gable posts, cross bracing, canopy frames.
export function wallMembers() {
  const out = [];
  const add = (a, b, w, h = w) => out.push({ a, b, w, h });
  const { halfX: X, halfZ: Z, eave } = B;
  const rails = [B.wallH, 6.2, 7.8, 9.4, eave];

  rails.forEach((y) => {
    [-X, X].forEach((x) => add(p3(x * 1.012, y, -Z), p3(x * 1.012, y, Z), 0.12, 0.2));
    [-Z, Z].forEach((z) => add(p3(-X, y, z), p3(X, y, z), 0.2, 0.12));
  });
  // Gable ends: wind posts and the rails that step up under the roof
  [-Z, Z].forEach((z) => {
    [-16.5, -5.5, 5.5, 16.5].forEach((x) => add(p3(x, 0, z), p3(x, roofY(x), z), 0.3, 0.3));
    [12.6, 14].forEach((y) => {
      const reach = X * (1 - (y - eave) / B.rise);
      add(p3(-reach, y, z), p3(reach, y, z), 0.14, 0.12);
    });
  });
  // Cross bracing in the end bays and the middle bay
  [0, 3, B.bays - 1].forEach((i) => {
    [-X, X].forEach((x) => {
      add(p3(x, 0.4, frameZ(i)), p3(x, eave - 0.3, frameZ(i + 1)), 0.09);
      add(p3(x, eave - 0.3, frameZ(i)), p3(x, 0.4, frameZ(i + 1)), 0.09);
    });
  });
  // Cantilever canopy along the dock side
  const cy = B.canopyY;
  for (let i = 0; i < B.lines; i++) {
    const z = frameZ(i);
    add(p3(X, cy, z), p3(X + B.canopyOut, cy + 0.35, z), 0.2, 0.34);
    add(p3(X, cy - 1.3, z), p3(X + B.canopyOut * 0.6, cy + 0.1, z), 0.12);
  }
  [1.8, 3.6, B.canopyOut].forEach((d) =>
    add(p3(X + d, cy + 0.3 + d * 0.06, -Z), p3(X + d, cy + 0.3 + d * 0.06, Z), 0.14, 0.18),
  );
  // Higher canopy on the front gable
  [0, 5.5, 11, 16.5, X].forEach((x) => add(p3(x, 8.2, Z), p3(x, 8.5, Z + 4), 0.2, 0.3));
  [2, 4].forEach((d) => add(p3(0, 8.45 + d * 0.07, Z + d), p3(X, 8.45 + d * 0.07, Z + d), 0.14, 0.18));
  return out;
}

export function mezzanineMembers() {
  const out = [];
  const add = (a, b, w, h = w) => out.push({ a, b, w, h });
  const y = B.mezzH;
  for (let i = 0; i < B.lines; i++) add(p3(-B.halfX, y - 0.3, frameZ(i)), p3(0, y - 0.3, frameZ(i)), 0.24, 0.55);
  for (let x = -B.halfX; x <= 0.01; x += 2.75) add(p3(x, y - 0.02, -B.halfZ), p3(x, y - 0.02, B.halfZ), 0.12, 0.2);
  // Handrail along the open edge
  [0.55, 1.1].forEach((h) => add(p3(0.1, y + h, -B.halfZ), p3(0.1, y + h, B.halfZ), 0.07));
  for (let z = -B.halfZ; z <= B.halfZ; z += 2) add(p3(0.1, y, z), p3(0.1, y + 1.1, z), 0.07);
  return out;
}

export const insideDock = (x, z) => x > B.outX - 1 && DOCKS.some((d) => Math.abs(z - d) < 5.2);

// Line drawing of the finished building, generated from the same members the steel is built from.
export function wireSegments() {
  const pos = [];
  const heat = [];
  const color = new THREE.Color();
  const push = (a, b, ta = 0, tb = ta) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    heatColor(color, ta);
    heat.push(color.r, color.g, color.b);
    heatColor(color, tb);
    heat.push(color.r, color.g, color.b);
  };
  const v = p3;
  const m = B.monitor;

  for (let i = 0; i < B.lines; i++) {
    const z = frameZ(i);
    columnLinesX.forEach((x) => push(v(x, 0, z), v(x, roofY(x), z), 0.85, 0.5));
    [-1, 1].forEach((side) => {
      for (let k = 0; k < 8; k++) {
        const x0 = (side * B.halfX * k) / 8;
        const x1 = (side * B.halfX * (k + 1)) / 8;
        const load = (x) => 0.2 + 0.7 * Math.abs(Math.cos((x / B.halfX) * Math.PI * 2));
        push(v(x0, roofY(x0), z), v(x1, roofY(x1), z), load(x0), load(x1));
        push(v(x0, roofY(x0) - 0.6, z), v(x1, roofY(x1) - 0.6, z), load(x0) * 0.8, load(x1) * 0.8);
      }
      push(v(side * m.half, roofY(m.half), z), v(side * m.half, monitorEave, z), 0.3);
      push(v(side * m.half, monitorEave, z), v(0, monitorEave + m.rise, z), 0.3);
    });
  }

  purlinStations().forEach((s, k) => {
    push(v(s.x, s.y, -B.halfZ), v(s.x, s.y, B.halfZ), 0.1 + (k % 3) * 0.03);
  });
  [...wallMembers(), ...mezzanineMembers()].forEach((q) => push(q.a, q.b, 0.08));
  [-B.halfX, B.halfX].forEach((x) => push(v(x, 0, -B.halfZ), v(x, 0, B.halfZ), 0.05));
  [-B.halfZ, B.halfZ].forEach((z) => push(v(-B.halfX, 0, z), v(B.halfX, 0, z), 0.05));

  return { positions: new Float32Array(pos), heat: new Float32Array(heat) };
}

function heatColor(out, t) {
  const stops = [
    [0.1, 0.35, 0.9],
    [0.1, 0.8, 0.7],
    [0.95, 0.75, 0.15],
    [0.95, 0.2, 0.12],
  ];
  const x = Math.min(0.999, t) * (stops.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  out.setRGB(
    stops[i][0] + (stops[i + 1][0] - stops[i][0]) * f,
    stops[i][1] + (stops[i + 1][1] - stops[i][1]) * f,
    stops[i][2] + (stops[i + 1][2] - stops[i][2]) * f,
  );
}

// Flat site plan drawn on the ground during the planning chapter.
export function planSegments() {
  const pos = [];
  const seg = (ax, az, bx, bz) => pos.push(ax, 0.1, az, bx, 0.1, bz);
  const chain = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / 3.4);
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = t0 + (i % 3 === 2 ? 0.2 : 0.62) / n;
      seg(ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, az + (bz - az) * t1);
    }
  };

  columnLinesX.forEach((x) => chain(x, -B.outZ - 8, x, B.outZ + 8));
  for (let i = 0; i < B.lines; i++) chain(-B.outX - 8, frameZ(i), B.outX + 8, frameZ(i));

  const rect = [
    [-B.halfX, -B.halfZ],
    [B.halfX, -B.halfZ],
    [B.halfX, B.halfZ],
    [-B.halfX, B.halfZ],
  ];
  rect.forEach(([x, z], i) => {
    const [nx, nz] = rect[(i + 1) % 4];
    seg(x, z, nx, nz);
  });

  const outer = roundedPath(B.outX, B.outZ, B.cornerR, 2);
  outer.forEach((p, i) => {
    const q = outer[(i + 1) % outer.length];
    if (!insideDock(p.x, p.z) || !insideDock(q.x, q.z)) seg(p.x, p.z, q.x, q.z);
  });
  columnLinesX.forEach((x) => {
    for (let i = 0; i < B.lines; i++) {
      const z = frameZ(i);
      seg(x - 1.1, z, x + 1.1, z);
      seg(x, z - 1.1, x, z + 1.1);
      seg(x - 0.5, z - 0.5, x + 0.5, z - 0.5);
      seg(x + 0.5, z - 0.5, x + 0.5, z + 0.5);
      seg(x + 0.5, z + 0.5, x - 0.5, z + 0.5);
      seg(x - 0.5, z + 0.5, x - 0.5, z - 0.5);
    }
  });

  // Truck swing arcs into each dock
  DOCKS.forEach((d) => {
    for (let i = 0; i < 18; i++) {
      const a0 = (i / 18) * (Math.PI / 2);
      const a1 = ((i + 1) / 18) * (Math.PI / 2);
      const r = 15;
      seg(B.outX + Math.sin(a0) * r, d + 5 + r - Math.cos(a0) * r - 15, B.outX + Math.sin(a1) * r, d + 5 + r - Math.cos(a1) * r - 15);
    }
    seg(B.outX, d - 5, B.outX + 8, d - 5);
    seg(B.outX, d + 5, B.outX + 8, d + 5);
  });

  // Overall dimension strings
  const dimX = B.outZ + 15;
  seg(-B.outX, dimX, B.outX, dimX);
  columnLinesX.forEach((x) => seg(x, dimX - 1.6, x, dimX + 1.6));
  const dimZ = -B.outX - 15;
  seg(dimZ, -B.outZ, dimZ, B.outZ);
  for (let i = 0; i < B.lines; i++) seg(dimZ - 1.4, frameZ(i), dimZ + 1.4, frameZ(i));

  return new Float32Array(pos);
}
