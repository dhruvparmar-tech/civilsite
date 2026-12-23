import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CAMERA_KEYS, TL } from './config.js';
import { createAtmosphere } from './atmosphere.js';
import { createBlueprint } from './blueprint.js';
import { createEnvelope } from './envelope.js';
import { createCrane, createSiteProps, createStation } from './equipment.js';
import { createGround } from './ground.js';
import { createSiteworks } from './siteworks.js';
import { createSteel } from './steel.js';
import { clamp, lerp, noiseTexture, seg, smooth } from './util.js';

const catmull = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

const QUALITY = {
  high: { dpr: 2, bloom: true, samples: 4 },
  mid: { dpr: 1.5, bloom: true, samples: 2 },
  low: { dpr: 1.25, bloom: false, samples: 0 },
};

export function createStage(canvas, { tier = 'high' } = {}) {
  const q = QUALITY[tier];
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !q.bloom,
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false,
  });
  let dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 2, 3000);

  const noise = noiseTexture();
  const atmosphere = createAtmosphere(scene, renderer, noise, tier);
  const ground = createGround(noise);
  const blueprint = createBlueprint(tier);
  const station = createStation();
  const crane = createCrane();
  const steel = createSteel(crane);
  const envelope = createEnvelope(renderer, tier);
  const site = createSiteworks(tier);
  const props = createSiteProps();

  scene.add(ground.mesh, blueprint.group, station.group, crane.root, crane.world, steel.group, envelope.group, site.group, props.mesh);

  let composer = null;
  let bloom = null;
  if (q.bloom) {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.samples });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.42, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  let width = 1;
  let height = 1;
  let aspect = 1;
  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    aspect = width / height;
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
    }
  }

  const pos = new THREE.Vector3();
  const tgt = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let orbit = 0;

  function sampleCamera(p, time) {
    const K = CAMERA_KEYS;
    let i = 0;
    while (i < K.length - 2 && p > K[i + 1].t) i++;
    const b = K[i];
    const c = K[i + 1];
    const a = K[i - 1] || b;
    const d = K[i + 2] || c;
    const u = clamp((p - b.t) / (c.t - b.t));

    for (let k = 0; k < 3; k++) {
      pos.setComponent(k, catmull(a.pos[k], b.pos[k], c.pos[k], d.pos[k], u));
      tgt.setComponent(k, catmull(a.tgt[k], b.tgt[k], c.tgt[k], d.tgt[k], u));
    }
    const fov = lerp(b.fov, c.fov, smooth(u));
    const sx = lerp(b.sx, c.sx, smooth(u));
    const sy = lerp(b.sy, c.sy, smooth(u));
    const tight = lerp(b.tight || 0, c.tight || 0, smooth(u));

    // Narrow screens see less sideways: pull back, and frame the model above the copy instead
    const portrait = clamp((1.25 - aspect) / 0.75);
    const pull = lerp(1, lerp(1.9, 1.05, tight), portrait);
    pos.sub(tgt).multiplyScalar(pull).add(tgt);

    // Slow drift on the hero and the closing shot, and a small parallax from the pointer
    const idle = 1 - seg(p, [0, 0.03]);
    if (idle > 0 || orbit !== 0) {
      const a2 = Math.sin(time * 0.14) * 0.05 * idle + orbit;
      const dx = pos.x - tgt.x;
      const dz = pos.z - tgt.z;
      pos.x = tgt.x + dx * Math.cos(a2) - dz * Math.sin(a2);
      pos.z = tgt.z + dx * Math.sin(a2) + dz * Math.cos(a2);
    }

    camera.position.copy(pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(tgt);
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    const dist = pos.distanceTo(tgt) * 0.02;
    camera.position.addScaledVector(right, pointer.sx * dist).addScaledVector(up, pointer.sy * dist * 0.6);
    camera.lookAt(tgt);

    camera.fov = fov;
    if (portrait > 0.5) {
      camera.setViewOffset(width, height, 0, sy * height, width, height);
    } else {
      camera.setViewOffset(width, height, -sx * width * clamp((aspect - 1) / 0.4), 0, width, height);
    }
    camera.updateProjectionMatrix();
  }

  let progress = -1;
  let dirtyShadows = true;
  let shadowsReady = false;

  function setProgress(p) {
    if (p === progress) return;
    if (Math.abs(p - progress) > 1e-5) dirtyShadows = true;
    progress = p;
    atmosphere.update(p);
    ground.update(p);
    blueprint.update(p);
    station.update(p);
    crane.update(p);
    steel.update(p);
    envelope.update(p);
    site.update(p);
    props.update(p);

    if (bloom) {
      const day = seg(p, TL.reveal);
      const dusk = seg(p, TL.dusk);
      bloom.strength = lerp(lerp(0.3, 0.08, day), 0.34, dusk);
      bloom.threshold = lerp(0.82, 0.95, day);
    }
  }

  let time = 0;
  let last = performance.now();
  let running = false;
  let raf = 0;
  let beforeFrame = null;

  // Drop resolution if the device can't hold frame rate
  let frames = 0;
  let spent = 0;
  const floor = tier === 'low' ? 0.8 : 1;
  function watchFrameRate(ms) {
    frames++;
    spent += ms;
    if (frames < 50) return;
    const avg = spent / frames;
    frames = 0;
    spent = 0;
    if (avg > 26 && dpr > floor) {
      dpr = Math.max(floor, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      resize();
    }
  }

  function renderFrame(now) {
    const ms = Math.min(100, now - last);
    last = now;
    const dt = ms / 1000;
    time += dt;
    if (beforeFrame) beforeFrame(dt);

    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 3));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 3));

    const p = Math.max(0, progress);
    sampleCamera(p, time);
    atmosphere.tick(time, camera);
    site.tick(time, dt);

    // Receivers need a real shadow texture from the first frame, even before anything casts
    if (!shadowsReady || ((dirtyShadows || p > TL.vehicles[0]) && p > TL.pads[0])) {
      renderer.shadowMap.needsUpdate = true;
      shadowsReady = true;
    }
    dirtyShadows = false;

    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
    watchFrameRate(ms);
  }

  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    renderFrame(now);
  }

  const projected = new THREE.Vector3();

  resize();
  setProgress(0);

  return {
    setProgress,
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },
    setIntro(t) {
      blueprint.setIntro(t);
      const p = progress;
      progress = -1;
      setProgress(Math.max(0, p));
    },
    onFrame(fn) {
      beforeFrame = fn;
    },
    fontsReady() {
      blueprint.fontsReady();
    },
    project(v3) {
      projected.copy(v3).project(camera);
      return {
        x: ((projected.x + 1) / 2) * width,
        y: ((1 - projected.y) / 2) * height,
        behind: projected.z > 1,
      };
    },
    resize,
    orbit(a) {
      orbit = a;
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    renderOnce() {
      renderFrame(performance.now());
    },
    info: () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries, dpr, tier }),
  };
}
