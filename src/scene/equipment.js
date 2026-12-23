import * as THREE from 'three';
import { COLORS, CRANE, SITE_STATION, STATION_SCALE, TL } from './config.js';
import { beam, box, merge, outCubic, paint, seg, smooth } from './util.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);

export function createStation() {
  const group = new THREE.Group();
  const scale = STATION_SCALE;
  const legs = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    return paint(beam(v(0, 1.42, 0), v(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72), 0.05), 0xd9a520);
  });
  const parts = [
    ...legs,
    paint(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12).translate(0, 1.44, 0), 0x2a2a2c),
    box(0.26, 0.3, 0.2, 0, 1.62, 0, 0xe8b92c),
    box(0.08, 0.2, 0.22, 0, 1.62, 0, 0x1f1f21),
    paint(new THREE.CylinderGeometry(0.06, 0.075, 0.34, 10).rotateX(Math.PI / 2).translate(0, 1.72, 0.04), 0x2d2d30),
    box(0.3, 0.05, 0.2, 0, 1.47, 0, 0x1f1f21),
  ];
  const mesh = new THREE.Mesh(
    merge(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25, emissive: 0x3a2a08 }),
  );
  mesh.castShadow = true;
  group.add(mesh);
  group.position.set(SITE_STATION.x, 0, SITE_STATION.z);
  group.scale.setScalar(scale);
  group.rotation.y = -2.35;

  return {
    group,
    update(p) {
      const t = outCubic(seg(p, TL.station));
      const out = 1 - seg(p, TL.pads);
      group.visible = t > 0 && out > 0;
      group.scale.setScalar(scale * t * out);
    },
  };
}

function lattice(a, b, width, panels, chord = 0.14, brace = 0.07) {
  // Square lattice between a and b, used for the tower mast
  const parts = [];
  const dir = b.clone().sub(a);
  const step = dir.clone().multiplyScalar(1 / panels);
  const w = width / 2;
  const corners = [v(-w, 0, -w), v(w, 0, -w), v(w, 0, w), v(-w, 0, w)];
  corners.forEach((c) => parts.push(beam(a.clone().add(c), b.clone().add(c), chord)));
  for (let i = 0; i < panels; i++) {
    const base = a.clone().add(step.clone().multiplyScalar(i));
    const top = base.clone().add(step);
    corners.forEach((c, k) => {
      const d = corners[(k + 1) % 4];
      parts.push(beam(base.clone().add(c), base.clone().add(d), brace));
      parts.push(beam(base.clone().add(i % 2 ? c : d), top.clone().add(i % 2 ? d : c), brace));
    });
  }
  return merge(parts);
}

function triangularJib(length, depth, width, panels) {
  const parts = [];
  const s = length / panels;
  const w = width / 2;
  parts.push(beam(v(-w, 0, 0), v(-w, 0, length), 0.16));
  parts.push(beam(v(w, 0, 0), v(w, 0, length), 0.16));
  parts.push(beam(v(0, depth, 0), v(0, depth * 0.25, length), 0.14));
  for (let i = 0; i < panels; i++) {
    const z0 = i * s;
    const z1 = z0 + s;
    const h = (z) => depth + (depth * 0.25 - depth) * (z / length);
    parts.push(beam(v(-w, 0, z0), v(0, h(z1), z1), 0.07));
    parts.push(beam(v(w, 0, z0), v(0, h(z1), z1), 0.07));
    parts.push(beam(v(-w, 0, z1), v(w, 0, z1), 0.07));
  }
  return merge(parts);
}

export function createCrane() {
  const root = new THREE.Group();
  root.position.set(CRANE.x, 0, CRANE.z);

  const paintYellow = new THREE.MeshStandardMaterial({ color: 0xf0ae1a, roughness: 0.5, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2c2f, roughness: 0.6, metalness: 0.4 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.5 });

  const shadow = (m) => {
    m.castShadow = true;
    return m;
  };

  const mast = shadow(new THREE.Mesh(lattice(v(0, 0, 0), v(0, CRANE.height, 0), 2.4, 13), paintYellow));
  const footing = new THREE.Mesh(new THREE.BoxGeometry(7, 0.9, 7), dark);
  footing.position.y = 0.3;
  root.add(mast, footing);

  const slew = new THREE.Group();
  slew.position.y = CRANE.height;
  root.add(slew);

  const jib = shadow(new THREE.Mesh(triangularJib(CRANE.jib, 2.3, 1.7, 30), paintYellow));
  jib.position.y = 0.4;
  slew.add(jib);

  const counter = shadow(new THREE.Mesh(triangularJib(CRANE.counter, 1.2, 1.7, 8), paintYellow));
  counter.rotation.y = Math.PI;
  counter.position.y = 0.4;
  slew.add(counter);

  const ballast = new THREE.Mesh(new THREE.BoxGeometry(3, 2.8, 4.8), new THREE.MeshStandardMaterial({ color: 0x8c8880, roughness: 0.9 }));
  ballast.position.set(0, -1.1, -CRANE.counter + 3);
  shadow(ballast);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 1.9), dark);
  cab.position.set(1.6, -1.1, 1.2);
  const apex = shadow(new THREE.Mesh(lattice(v(0, 0.4, 0), v(0, 9, 0), 1.3, 4, 0.1, 0.05), paintYellow));
  const tieFront = shadow(new THREE.Mesh(beam(v(0, 9, 0), v(0, 2.8, CRANE.jib * 0.72), 0.06), cableMat));
  const tieBack = shadow(new THREE.Mesh(beam(v(0, 9, 0), v(0, 1.8, -CRANE.counter + 2), 0.06), cableMat));
  slew.add(ballast, cab, apex, tieFront, tieBack);

  const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2), dark);
  trolley.position.y = -0.1;
  slew.add(trolley);

  const unit = new THREE.BoxGeometry(1, 1, 1);
  const cable = shadow(new THREE.Mesh(unit, cableMat));
  slew.add(cable);
  const hook = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.5), new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5 })));
  slew.add(hook);

  const slingA = shadow(new THREE.Mesh(unit, cableMat));
  const slingB = shadow(new THREE.Mesh(unit, cableMat));
  const world = new THREE.Group();
  world.add(slingA, slingB);

  const hookWorld = new THREE.Vector3();
  const stretch = (mesh, a, b) => {
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.set(0.05, 0.05, a.distanceTo(b));
    mesh.lookAt(b);
  };

  let height = 1;
  return {
    root,
    world,
    aim(x, y, z) {
      const dx = x - CRANE.x;
      const dz = z - CRANE.z;
      const radius = Math.min(CRANE.jib - 2, Math.hypot(dx, dz));
      slew.rotation.y = Math.atan2(dx, dz);
      const top = CRANE.height * height;
      const drop = Math.max(1, top - y);
      trolley.position.z = radius;
      cable.position.set(0, -drop / 2, radius);
      cable.scale.set(0.09, drop, 0.09);
      hook.position.set(0, -drop, radius);
      hookWorld.set(x, y, z);
    },
    slings(active, a, b) {
      slingA.visible = slingB.visible = active;
      if (!active) return;
      stretch(slingA, hookWorld, a);
      stretch(slingB, hookWorld, b);
    },
    update(p) {
      const up = outCubic(seg(p, TL.craneUp));
      const down = smooth(seg(p, TL.craneDown));
      height = up * (1 - down);
      root.visible = height > 0.01;
      world.visible = root.visible;
      mast.scale.y = Math.max(0.001, height);
      slew.position.y = CRANE.height * height;
      slew.visible = up > 0.45;
    },
  };
}

// Site props that dress the construction phase; cleared before the paving goes down
export function createSiteProps() {
  const parts = [
    box(12, 2.6, 2.4, 40, 1.3, 42, 0xb5502a),
    box(12, 2.6, 2.4, 40, 3.9, 42, 0x2c5f8a),
    box(12, 2.6, 2.4, 40, 1.3, 45.2, 0x2f7d4f),
    box(9, 2.8, 3.4, -36, 1.4, -48, 0xe8e4da),
    box(9.4, 0.18, 3.8, -36, 2.9, -48, 0x8a8880),
    box(1, 1.9, 0.06, -36, 1.05, -46.27, 0x3d3f43),
    box(2.2, 1, 0.06, -39, 1.7, -46.27, 0x20323c),
    box(2.2, 1, 0.06, -33, 1.7, -46.27, 0x20323c),
  ];
  // Loose rebar and steel lengths by the laydown area
  for (let i = 0; i < 7; i++) parts.push(box(0.3, 0.3, 11, 28 + i * 0.5, 0.15 + (i % 2) * 0.3, -46, 0x5b6b7c));
  const mesh = new THREE.Mesh(
    merge(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2 }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    update(p) {
      mesh.visible = p > TL.pads[0] && p < TL.paving[0];
    },
  };
}
