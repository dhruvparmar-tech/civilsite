// Draggable gold wireframe massing for projects that have no photos yet.
// One renderer is reused, so opening many projects never piles up WebGL contexts.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:none';
canvas.setAttribute('role', 'img');

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, {
  enableZoom: false, enablePan: false, enableDamping: true, maxPolarAngle: 1.45,
  autoRotate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, autoRotateSpeed: 1.2,
});
const gold = new THREE.LineBasicMaterial({ color: 0xf2b422 });
const faint = new THREE.LineBasicMaterial({ color: 0xf2b422, transparent: true, opacity: 0.35 });
let model = new THREE.Group();
let raf = 0;

function make(type) {
  const g = new THREE.Group();
  const add = (geo, x, y, z, mat = gold) => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mat);
    l.position.set(x, y, z);
    geo.dispose();
    g.add(l);
    return l;
  };
  // w, h, d sit on the ground at x, z; floor lines every `step`
  const box = (w, h, d, x = 0, z = 0, step = 0, y = 0) => {
    add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z);
    for (let f = step; step && f < h - 0.1; f += step) add(new THREE.BoxGeometry(w, 0.001, d), x, y + f, z, faint);
  };
  // Pitched roof: a triangle pushed along z
  const gable = (w, h, rise, d, x = 0, z = 0) => {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
    add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), x, h, z - d / 2);
  };

  add(new THREE.BoxGeometry(14, 0.001, 14), 0, 0, 0, faint);
  if (type === 'township') {
    for (const x of [-4.2, 0, 4.2]) for (const z of [-3.2, 3.2]) {
      box(2.6, 1.8, 3, x, z, 0.9);
      gable(2.8, 1.8, 0.9, 3.2, x, z);
    }
  } else if (type === 'hotel') {
    box(10, 1.4, 6);
    box(7, 5.6, 3.4, 0, -0.6, 0.8, 1.4);
    box(3, 0.3, 1.6, 0, 3.8, 0, 1.1);
  } else if (type === 'factory') {
    box(10, 2.4, 7);
    for (const x of [-3.33, 0, 3.33]) gable(3.33, 2.4, 1.1, 7, x);
    for (const x of [-3, 3]) add(new THREE.CylinderGeometry(0.35, 0.5, 6, 10), x, 3, -4.8);
  } else if (type === 'yard') {
    for (const x of [-4, -1.3, 1.4]) for (const z of [-3.5, 0, 3.5]) box(2.2, x === -1.3 ? 1.8 : 0.9, 2.6, x, z, 0.9);
    box(2, 1.2, 3, 5, 4);
  } else if (type === 'corporate') {
    box(5, 7.5, 4.5, -1.5, 0, 0.9);
    box(4.5, 3.6, 4.5, 3.2, 0, 0.9);
    box(2, 0.6, 2, -1.5, 0, 0, 7.5);
  } else {
    box(7, 3, 12, 0, 0, 0);
    gable(7.3, 3, 1.1, 12);
    for (let z = -4; z <= 4; z += 2) box(7, 3, 0.001, 0, z);
    for (const z of [-4, 0, 4]) box(0.8, 1.4, 1.6, 3.9, z);
  }
  return g;
}

function loop() {
  raf = requestAnimationFrame(loop);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  controls.update();
  renderer.render(scene, camera);
}

export function hideMassing() {
  cancelAnimationFrame(raf);
}

export function showMassing(host, type) {
  hideMassing();
  scene.remove(model);
  model.traverse((o) => o.geometry?.dispose());
  model = make(type);
  scene.add(model);
  canvas.setAttribute('aria-label', `Rotatable 3D ${type} massing model`);
  host.replaceChildren(canvas);
  const far = host.clientWidth < host.clientHeight ? 44 : 32;
  camera.position.set(0.62, 0.45, 0.65).normalize().multiplyScalar(far);
  controls.target.set(0, 1.8, 0);
  loop();
}
