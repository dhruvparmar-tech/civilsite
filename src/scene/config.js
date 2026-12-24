// The building itself is defined in plan.js, from the GA drawing. These are its limits in
// scene units, used by the landscaping round it.
import { DOOR_FRONT, LENGTH, S, XA } from './plan.js';

export const B = {
  outX: XA * S,
  outZ: (LENGTH / 2) * S,
  cornerR: 1,
};

export const PLOT = { x: 50, z: 58 };
export const ROAD = { width: 14, foot: 5 };
export const DOCKS = DOOR_FRONT.filter((_, i) => i % 3 === 0).map((g) => (LENGTH / 2 - g) * S).reverse();
export const CRANE = { x: 45, z: -10, height: 33, jib: 78, counter: 22 };
export const SITE_STATION = { x: 34, z: 54 };
export const STATION_SCALE = 1.5;

export const COLORS = {
  gold: 0xf2b422,
  steel: 0x87919a,
  concrete: 0xa8a39a,
  roof: 0xe4e9ed,
  cladding: 0xd9dad6,
  white: 0xf0ede6,
  timber: 0xb0763a,
  plinth: 0x56544f,
  glass: 0x10201f,
  paver: 0x8b8a84,
  asphalt: 0x3f4043,
};

// Scroll timeline. Every value is a fraction of the story section's scroll length.
export const TL = {
  flatten: [0.025, 0.08],
  wireFade: [0.07, 0.095],
  boundary: [0.085, 0.135],
  stakes: [0.09, 0.14],
  station: [0.05, 0.1],
  laser: [0.1, 0.15],
  plan: [0.155, 0.225],
  stamp: [0.242, 0.272],
  stampFade: [0.3, 0.33],
  wireRise: [0.3, 0.365],
  fea: [0.335, 0.385],
  feaFade: [0.41, 0.44],
  boq: [0.385, 0.45],
  reveal: [0.46, 0.55],
  planFade: [0.47, 0.53],
  pads: [0.53, 0.57],
  slab: [0.55, 0.595],
  craneUp: [0.545, 0.595],
  columns: [0.575, 0.62],
  mezzanine: [0.605, 0.665],
  trusses: [0.645, 0.73],
  purlins: [0.72, 0.765],
  roof: [0.765, 0.815],
  walls: [0.835, 0.875],
  canopy: [0.855, 0.89],
  fascia: [0.86, 0.895],
  craneDown: [0.87, 0.91],
  paving: [0.885, 0.925],
  planting: [0.905, 0.955],
  vehicles: [0.925, 0.975],
  dusk: [0.925, 1],
};

// Story chapters shown over the 3D scene, mapped from the nine services in the company profile.
export const CHAPTERS = [
  { id: 'hero', range: [0, 0.03] },
  { id: 'survey', range: [0.055, 0.14], act: 1, service: 0 },
  { id: 'planning', range: [0.155, 0.235], act: 1, service: 1 },
  { id: 'liaison', range: [0.24, 0.3], act: 1, service: 2 },
  { id: 'structure', range: [0.31, 0.385], act: 2, service: 3 },
  { id: 'cost', range: [0.39, 0.45], act: 2, service: 4 },
  { id: 'tender', range: [0.46, 0.53], act: 2, service: 5 },
  { id: 'manage', range: [0.54, 0.77], act: 3, service: 6 },
  { id: 'supervise', range: [0.775, 0.885], act: 3, service: 7 },
  { id: 'complete', range: [0.895, 1], act: 3, service: 8 },
];

// Camera path. t = scroll fraction, sx = horizontal framing shift on wide screens,
// sy = vertical framing shift on portrait screens, tight = keep the distance on phones
// (used where the camera is inside the structure).
export const CAMERA_KEYS = [
  { t: 0.0, pos: [104, 36, 126], tgt: [-6, 3, 2], fov: 30, sx: 0.18, sy: 0.23 },
  { t: 0.045, pos: [98, 34, 118], tgt: [0, 1, 0], fov: 30, sx: 0.13, sy: 0.1 },
  { t: 0.095, pos: [40.5, 2.2, 66], tgt: [22, 2.2, 40], fov: 38, sx: 0.13, sy: 0.08 },
  { t: 0.135, pos: [50, 8, 80], tgt: [12, 0.5, 20], fov: 40, sx: 0.14, sy: 0.08 },
  { t: 0.19, pos: [10, 222, 46], tgt: [0, 0, 2], fov: 30, sx: 0.14, sy: 0.08 },
  { t: 0.26, pos: [-8, 182, 40], tgt: [-4, 0, 4], fov: 30, sx: 0.15, sy: 0.08 },
  { t: 0.33, pos: [96, 52, 118], tgt: [0, 2, 0], fov: 30, sx: 0.16, sy: 0.1 },
  { t: 0.41, pos: [-112, 42, 108], tgt: [0, 3, 0], fov: 30, sx: 0.15, sy: 0.1 },
  { t: 0.5, pos: [-118, 28, -34], tgt: [0, 3, 0], fov: 32, sx: 0.14, sy: 0.1 },
  { t: 0.565, pos: [-92, 20, 70], tgt: [0, 2, 2], fov: 34, sx: 0.14, sy: 0.08 },
  { t: 0.625, pos: [-66, 15, 58], tgt: [-4, 3, 0], fov: 38, sx: 0.12, sy: 0.07 },
  { t: 0.66, pos: [-8, 22, 76], tgt: [2, 3, 0], fov: 42, sx: 0.1, sy: 0.06 },
  { t: 0.695, pos: [17, 2.2, 23], tgt: [7, 5.5, -22], fov: 60, sx: 0.06, sy: 0.04, tight: 1 },
  { t: 0.735, pos: [17, 2.6, 6], tgt: [4, 6.5, -34], fov: 60, sx: 0.06, sy: 0.04, tight: 1 },
  { t: 0.765, pos: [10, 6.6, 6], tgt: [-4, 6, -30], fov: 60, sx: 0.05, sy: 0.03, tight: 1 },
  { t: 0.8, pos: [-3, 6.4, -34], tgt: [0, 6.6, 6], fov: 64, sx: 0.04, sy: 0.03, tight: 1 },
  { t: 0.822, pos: [-46, 9, -34], tgt: [-4, 4, -8], fov: 44, sx: 0.1, sy: 0.06 },
  { t: 0.865, pos: [88, 34, 40], tgt: [6, 2, 0], fov: 36, sx: 0.13, sy: 0.08 },
  { t: 0.905, pos: [104, 44, 74], tgt: [6, 2, 4], fov: 32, sx: 0.13, sy: 0.08 },
  { t: 0.96, pos: [86, 42, 100], tgt: [4, 2, 4], fov: 30, sx: 0.1, sy: 0.1 },
  { t: 1.0, pos: [88, 17, 92], tgt: [4, 4, 2], fov: 30, sx: 0.15, sy: 0.04 },
];
