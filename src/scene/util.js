import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (p, [a, b]) => clamp((p - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const outCubic = (t) => 1 - Math.pow(1 - t, 3);
export const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const outBack = (t, s = 1.4) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);

// Local progress of item i of n on a shared 0-1 timeline; each item takes `span` of it.
export const staggered = (t, i, n, span = 0.35) => {
  const start = n > 1 ? (i / (n - 1)) * (1 - span) : 0;
  return clamp((t - start) / span);
};

export function random(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Point on a circular arc spanning `span` with height `rise`; u runs 0-1 from eave to eave.
export function arcAt(u, span, rise) {
  const R = (span * span) / 4 + rise * rise;
  const radius = R / (2 * rise);
  const half = Math.asin(span / 2 / radius);
  const a = lerp(-half, half, u);
  return {
    x: radius * Math.sin(a),
    y: radius * Math.cos(a) - (radius - rise),
    nx: Math.sin(a),
    ny: Math.cos(a),
  };
}

// Rounded rectangle walked anticlockwise from above, with outward normals.
export function roundedPath(hx, hz, r, step = 1) {
  const pts = [];
  const arc = (cx, cz, from) => {
    const n = Math.ceil(((Math.PI / 2) * r) / step);
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * (Math.PI / 2);
      pts.push({ x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, nx: Math.sin(a), nz: Math.cos(a) });
    }
  };
  const line = (ax, az, bx, bz, nx, nz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push({ x: lerp(ax, bx, t), z: lerp(az, bz, t), nx, nz });
    }
  };
  line(hx, -hz + r, hx, hz - r, 1, 0);
  arc(hx - r, hz - r, Math.PI / 2);
  line(hx - r, hz, -hx + r, hz, 0, 1);
  arc(-hx + r, hz - r, 0);
  line(-hx, hz - r, -hx, -hz + r, -1, 0);
  arc(-hx + r, -hz + r, -Math.PI / 2);
  line(-hx + r, -hz, hx - r, -hz, 0, -1);
  arc(hx - r, -hz + r, Math.PI);
  return pts;
}

// --- Geometry helpers ------------------------------------------------------------------

const _m = new THREE.Matrix4();
const _up = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

export function beam(a, b, w, h = w) {
  _a.copy(a);
  _b.copy(b);
  const g = new THREE.BoxGeometry(w, h, _a.distanceTo(_b));
  const dir = _b.clone().sub(_a).normalize();
  _up.set(0, 1, 0);
  if (Math.abs(dir.y) > 0.99) _up.set(1, 0, 0);
  _m.lookAt(_a, _b, _up);
  _m.setPosition(_a.clone().add(_b).multiplyScalar(0.5));
  g.applyMatrix4(_m);
  return g;
}

export function box(w, h, d, x = 0, y = 0, z = 0, color) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return color === undefined ? g : paint(g, color);
}

export function paint(g, color) {
  const c = new THREE.Color(color);
  const count = g.attributes.position.count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    data[i * 3] = c.r;
    data[i * 3 + 1] = c.g;
    data[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return g;
}

export function merge(list) {
  const flat = list.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    out.deleteAttribute('uv');
    if (out.attributes.uv1) out.deleteAttribute('uv1');
    return out;
  });
  return mergeGeometries(flat, false);
}

export function iSection(length, depth, width, web = 0.05, flange = 0.07) {
  const d = depth / 2;
  const w = width / 2;
  const t = web / 2;
  const s = new THREE.Shape();
  s.moveTo(-w, -d);
  s.lineTo(w, -d);
  s.lineTo(w, -d + flange);
  s.lineTo(t, -d + flange);
  s.lineTo(t, d - flange);
  s.lineTo(w, d - flange);
  s.lineTo(w, d);
  s.lineTo(-w, d);
  s.lineTo(-w, d - flange);
  s.lineTo(-t, d - flange);
  s.lineTo(-t, -d + flange);
  s.lineTo(-w, -d + flange);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function instanced(geometry, material, count, { cast = true, receive = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.frustumCulled = false;
  return mesh;
}

// Runs an instance animation only while its progress is changing.
export class InstanceAnim {
  constructor(mesh, count, write) {
    this.mesh = mesh;
    this.count = count;
    this.write = write;
    this.last = -1;
    mesh.visible = false;
  }

  update(t) {
    if (t === this.last) return;
    this.last = t;
    this.mesh.visible = t > 0;
    if (t <= 0) return;
    for (let i = 0; i < this.count; i++) this.write(i, t);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Tileable multi-channel noise, so ground and sky shaders can sample a texture
// instead of evaluating fbm per pixel (much cheaper on phones).
export function noiseTexture(size = 256) {
  const rand = random(7);
  const layers = [2, 5, 11, 23].map((cells) => {
    const grid = new Float32Array(cells * cells);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();
    return { cells, grid };
  });
  const data = new Uint8Array(size * size * 4);
  const sample = ({ cells, grid }, u, v) => {
    const x = u * cells;
    const y = v * cells;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const at = (a, b) => grid[((b + cells) % cells) * cells + ((a + cells) % cells)];
    return lerp(lerp(at(ix, iy), at(ix + 1, iy), fx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), fx), fy);
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const o = (y * size + x) * 4;
      const [a, b, c, d] = layers.map((l) => sample(l, u, v));
      data[o] = (0.5 * a + 0.3 * b + 0.2 * c) * 255;
      data[o + 1] = (0.5 * b + 0.3 * c + 0.2 * d) * 255;
      data[o + 2] = (0.6 * c + 0.4 * d) * 255;
      data[o + 3] = d * 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
