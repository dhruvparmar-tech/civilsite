import * as THREE from 'three';
import {
  columnsOf, DOOR_FRONT, endG, farD, frameG, frameW, GRID, LAST, LENGTH, MEZZ, OUTLINE, P,
  RIDGE_D, RIDGE_H, roofH, S, spansAt, startG, XA,
} from './plan.js';

export const MONITOR = { half: 1.75, rise: 1.5, cap: 0.45 };
export const monitorH = RIDGE_H + MONITOR.rise;

const member = (out) => (a, b, w, h = w) => out.push({ a, b, w: w * S, h: h * S });

export function purlinMembers() {
  const out = [];
  const add = member(out);
  const lines = [0.1];
  for (let d = 3.35; d < 80; d += 3.35) lines.push(d);
  lines.push(12.9, RIDGE_D - MONITOR.half, RIDGE_D + MONITOR.half, 57.3);
  lines.forEach((d) => {
    spansAt(d).forEach(([a, b]) => {
      if (b - a > 2) add(P(a, d, roofH(d) + 0.5), P(b, d, roofH(d) + 0.5), 0.2, 0.25);
    });
  });
  [-1, 0, 1].forEach((k) => {
    const d = RIDGE_D + k * MONITOR.half;
    const h = monitorH + (k ? 0 : MONITOR.cap);
    add(P(2, d, h), P(endG(d) - 3, d, h), 0.2, 0.2);
  });
  return out;
}

// Side rails, gable posts, cross bracing and the canopy frames
export function wallMembers() {
  const out = [];
  const add = member(out);
  const sides = OUTLINE.map((a, i) => [a, OUTLINE[(i + 1) % OUTLINE.length]]);
  sides.forEach(([[g0, d0], [g1, d1]]) => {
    [3.5, 5.6, 7.4, 9.1, 10.1, 11.7].forEach((h) => {
      // The eave drops as the building widens, so high rails stop where they meet the roof
      const reach = (RIDGE_H - h - 0.3) * 10;
      const cut = (d) => Math.min(RIDGE_D + reach, Math.max(RIDGE_D - reach, d));
      const along = (d) => P(d1 === d0 ? g0 : g0 + ((g1 - g0) * (d - d0)) / (d1 - d0), d, h);
      if (d0 === d1) {
        if (Math.abs(d0 - RIDGE_D) <= reach) add(P(g0, d0, h), P(g1, d1, h), 0.15, 0.2);
      } else if (cut(d0) !== cut(d1)) add(along(cut(d0)), along(cut(d1)), 0.15, 0.2);
    });
    add(P(g0, d0, roofH(d0)), P(g1, d1, roofH(d1)), 0.2, 0.3);
  });
  // Gable wind posts
  [0, LAST].forEach((i) => {
    for (let d = 6.7; d < frameW(i) - 3; d += 6.72) add(P(frameG(i, d), d, 0), P(frameG(i, d), d, roofH(d)), 0.3);
  });
  // Braced bays on the road side
  [0, 3, 8, 14, 18].forEach((i) => {
    add(P(GRID[i], 0, 0.4), P(GRID[i + 1], 0, 12.6), 0.1);
    add(P(GRID[i], 0, 12.6), P(GRID[i + 1], 0, 0.4), 0.1);
  });
  // 3 m canopy along the road side and across the office-end gable
  for (let i = 4; i <= LAST; i++) add(P(GRID[i], 0, 5.6), P(GRID[i], -3, 5.2), 0.2, 0.3);
  [-1.5, -3].forEach((d) => add(P(GRID[4], d, 5.4 + d * 0.07), P(LENGTH, d, 5.4 + d * 0.07), 0.15, 0.2));
  for (let d = 12.9; d <= 53.2; d += 6.7) add(P(0, d, 5.6), P(-3, d, 5.2), 0.2, 0.3);
  [-1.5, -3].forEach((g) => add(P(g, 12.9, 5.4 + g * 0.07), P(g, 53.1, 5.4 + g * 0.07), 0.15, 0.2));
  return out;
}

export function mezzanineMembers() {
  const out = [];
  const add = member(out);
  MEZZ.forEach((m) => {
    const low = (d) => Math.max(m.g0, startG(d));
    const high = (d) => Math.min(m.g1, endG(d));
    GRID.forEach((_, i) => {
      if (GRID[i] < m.g0 - 0.1 || GRID[i] > m.g1 + 0.1) return;
      const d1 = Math.min(m.d1, frameW(i));
      add(P(frameG(i, m.d0), m.d0, m.h - 0.45), P(frameG(i, d1), d1, m.h - 0.45), 0.3, 0.8);
    });
    for (let d = m.d0; d <= m.d1; d += 3.35) {
      if (high(d) - low(d) > 2) add(P(low(d), d, m.h - 0.1), P(high(d), d, m.h - 0.1), 0.15, 0.25);
    }
  });
  // Handrail along the open edge of the store floor, and the columns of the office block
  const m = MEZZ[0];
  [0.55, 1.1].forEach((h) => add(P(m.g0, RIDGE_D - 0.4, m.h + h), P(endG(RIDGE_D), RIDGE_D - 0.4, m.h + h), 0.08));
  for (let g = m.g0; g < endG(RIDGE_D); g += 2.5) add(P(g, RIDGE_D - 0.4, m.h), P(g, RIDGE_D - 0.4, m.h + 1.1), 0.08);
  for (let i = 0; i <= 4; i++) add(P(GRID[i], 12.87, 0), P(GRID[i], 12.87, 7.6), 0.35);
  return out;
}

export const insideDock = (x, z) =>
  x > XA * S - 1 && DOOR_FRONT.some((g) => Math.abs(z - (LENGTH / 2 - g) * S) < 2.5 * S);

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

  GRID.forEach((_, i) => {
    const w = frameW(i);
    const at = (d, h) => P(frameG(i, d), d, h);
    columnsOf(i).forEach((d) => push(at(d, 0), at(d, roofH(d)), 0.85, 0.5));
    const cuts = [0, RIDGE_D / 2, RIDGE_D, (RIDGE_D + w) / 2, w];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [cuts[k], cuts[k + 1]];
      const load = (d) => 0.25 + 0.65 * Math.abs(Math.cos((d / RIDGE_D) * Math.PI));
      push(at(a, roofH(a)), at(b, roofH(b)), load(a), load(b));
      push(at(a, roofH(a) - 0.9), at(b, roofH(b) - 0.9), load(a) * 0.8, load(b) * 0.8);
    }
    [-1, 1].forEach((s) => {
      const d = RIDGE_D + s * MONITOR.half;
      push(at(d, roofH(d)), at(d, monitorH), 0.3);
      push(at(d, monitorH), at(RIDGE_D, monitorH + MONITOR.cap), 0.3);
    });
  });

  // A lighter selection of the secondary steel, so the drawing stays readable
  purlinMembers().forEach((q, k) => k % 3 === 0 && push(q.a, q.b, 0.1));
  wallMembers().forEach((q, k) => (q.a.y === q.b.y ? k % 2 === 0 : true) && push(q.a, q.b, 0.08));
  mezzanineMembers().forEach((q, k) => k % 4 === 0 && push(q.a, q.b, 0.08));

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
  const seg = (a, b) => pos.push(a.x, 0.1, a.z, b.x, 0.1, b.z);
  const chain = (a, b) => {
    const n = Math.max(1, Math.floor(a.distanceTo(b) / 3.4));
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = t0 + (i % 3 === 2 ? 0.2 : 0.62) / n;
      seg(a.clone().lerp(b, t0), a.clone().lerp(b, t1));
    }
  };
  GRID.forEach((_, i) => chain(P(frameG(i, -7), -7, 0), P(frameG(i, frameW(i) + 7), frameW(i) + 7, 0)));
  [0, 12.87, RIDGE_D, 46.39].forEach((d) => chain(P(d > 45 ? startG(d) - 6 : -6, d, 0), P(endG(d) + 6, d, 0)));
  [0, 0.6].forEach((o) =>
    OUTLINE.forEach(([g, d], i) => {
      const [g1, d1] = OUTLINE[(i + 1) % OUTLINE.length];
      const inset = (gg, dd) => P(gg < 1 ? gg + o : gg > 30 ? gg - o : gg, dd < 1 ? dd + o : dd - o, 0);
      seg(inset(g, d), inset(g1, d1));
    }),
  );
  GRID.forEach((_, i) => {
    columnsOf(i).forEach((d) => {
      const c = P(frameG(i, d), d, 0);
      const q = (x, z) => c.clone().add(new THREE.Vector3(x, 0, z));
      seg(q(-0.8, 0), q(0.8, 0));
      seg(q(0, -0.8), q(0, 0.8));
      seg(q(-0.35, -0.35), q(0.35, -0.35));
      seg(q(0.35, -0.35), q(0.35, 0.35));
      seg(q(0.35, 0.35), q(-0.35, 0.35));
      seg(q(-0.35, 0.35), q(-0.35, -0.35));
    });
  });
  // Truck turning arcs into each shutter, and the overall length dimension
  DOOR_FRONT.forEach((g) => {
    for (let i = 0; i < 12; i++) {
      const pt = (a) => P(g - 2.5 - 14 * (1 - Math.cos(a)), -14 * Math.sin(a), 0);
      seg(pt((i / 12) * 1.57), pt(((i + 1) / 12) * 1.57));
    }
  });
  seg(P(0, -16, 0), P(LENGTH, -16, 0));
  GRID.forEach((g) => seg(P(g, -14.5, 0), P(g, -17.5, 0)));
  seg(P(-12, 0, 0), P(-12, farD(0), 0));
  [0, 57.455].forEach((d) => seg(P(-10.5, d, 0), P(-13.5, d, 0)));

  return new Float32Array(pos);
}
