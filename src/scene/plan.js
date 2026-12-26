// The warehouse as drawn in GA drawing CIL-1047 R4 (Globus Transitos, Mundra).
// All figures are real metres: g runs along the length from grid 1, d runs across
// from the road-side wall (grid A), h is height. P() converts them to scene units.
import * as THREE from 'three';

export const S = 0.6; // scene units per metre, so the building sits inside the site
export const XA = 40.5;

// Grid lines 1 to 21
export const GRID = [6.776, 7.5, 7.5, 6.971, 8.475, 7.946, 7.946, 7.946, 7.946, 7.944, 7.436, 7.436, 7.436,
  7.436, 7.436, 7.436, 7.436, 7.436, 7.436, 4.356].reduce((a, b) => [...a, a[a.length - 1] + b], [0]);
export const LENGTH = GRID[GRID.length - 1];
export const LAST = GRID.length - 1;

export const RIDGE_D = 26.275;
export const RIDGE_H = 15.75;
export const roofH = (d) => RIDGE_H - Math.abs(d - RIDGE_D) / 10; // 1:10 slope, eave 13.1 m at grid A

// The plot narrows: the far wall steps in at grid 5, then widens towards the far end
const BLOCK_G = GRID[4];
const BLOCK_D = 57.455;
export const farD = (g) => (g <= BLOCK_G + 0.01 ? BLOCK_D : 45.13 + 0.3125 * (g - BLOCK_G));
export const SKEW = 8.2 / 80; // the end wall on grid 21 is angled
export const endG = (d) => LENGTH - d * SKEW;
export const frameG = (i, d) => (i === LAST ? endG(d) : GRID[i]);
const END_D = (45.13 + 0.3125 * (LENGTH - BLOCK_G)) / (1 + 0.3125 * SKEW);
// Frames stop at the far wall, or at the angled end wall where they meet it first (grid 20)
export const frameW = (i) => (i === LAST ? END_D : i <= 4 ? BLOCK_D : Math.min(farD(GRID[i]), (LENGTH - GRID[i]) / SKEW));

// Wall outline as [g, d], walked from the office corner along the road side
export const OUTLINE = [[0, 0], [LENGTH, 0], [endG(END_D), END_D], [BLOCK_G, farD(BLOCK_G + 0.02)], [BLOCK_G, BLOCK_D], [0, BLOCK_D]];

// Where a line at distance d starts and finishes along the length
export const startG = (d) => (d <= farD(BLOCK_G + 0.02) ? 0 : BLOCK_G + Math.max(0, d - 45.13) / 0.3125);
export const spansAt = (d) => {
  const from = startG(d);
  const out = [[from, endG(d)]];
  if (from > BLOCK_G && d <= BLOCK_D) out.push([0, BLOCK_G]);
  return out;
};

export const P = (g, d, h) => new THREE.Vector3((XA - d) * S, h * S, (LENGTH / 2 - g) * S);

// Mezzanines: the store floor beyond the ridge, and the G+2 office block
export const MEZZ = [
  { g0: GRID[8], g1: LENGTH, d0: RIDGE_D, d1: 80, h: 7.6 },
  { g0: 0, g1: BLOCK_G, d0: 0, d1: 12.87, h: 4.6 },
  { g0: 0, g1: BLOCK_G, d0: 0, d1: 12.87, h: 7.6 },
];

// Roller shutters, 4.5 m wide and high
export const DOOR_FRONT = [33, 41, 57, 73, 88, 103, 118, 133]; // g, grid A
export const DOOR_GABLE = [16.2, 22.9, 29.6, 36.3, 43]; // d, grid 1
export const DOOR_REAR = [49, 73, 103]; // g, grid P

export const columnsOf = (i) => {
  const w = frameW(i);
  const inner = i <= 4 ? [6.16, 12.87, RIDGE_D, 45.13, 53.1] : [RIDGE_D];
  if (GRID[i] >= MEZZ[0].g0 - 0.1) inner.push(36.33, 46.39, 59.8, 73.2);
  return [0, ...inner.filter((d) => d < w - 3), w];
};
