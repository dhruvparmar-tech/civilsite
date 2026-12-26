import * as THREE from 'three';
import { COLORS, TL } from './config.js';
import {
  columnsOf, endG, farD, frameG, frameW, GRID, LAST, MEZZ, P, RIDGE_D, roofH, S, SKEW, startG,
} from './plan.js';
import { mezzanineMembers, MONITOR, monitorH, purlinMembers, wallMembers } from './structure.js';
import {
  beam, box, iSection, InstanceAnim, instanced, lerp, merge, outBack, outCubic, seg, smooth, staggered,
} from './util.js';

const N = GRID.length;
const CLEAR_Y = 20;
const SLING = 9;
const stackZ = (i) => 47 + (LAST - i) * 0.5;

// One portal rafter across the full width, built in place along its grid line
function rafterGeometry(i) {
  const w = frameW(i);
  const at = (d, h) => P(frameG(i, d), d, h);
  const parts = [];
  const cuts = [0, RIDGE_D - 7, RIDGE_D, RIDGE_D + 7, w - 6, w];
  for (let k = 0; k < cuts.length - 1; k++) {
    const [a, b] = [cuts[k], cuts[k + 1]];
    parts.push(beam(at(a, roofH(a)), at(b, roofH(b)), 0.07, 0.7 * S));
    [0.35, -0.35].forEach((o) => parts.push(beam(at(a, roofH(a) + o), at(b, roofH(b) + o), 0.22, 0.05)));
  }
  [[0, 5], [w, w - 5], [RIDGE_D, RIDGE_D - 5], [RIDGE_D, RIDGE_D + 5]].forEach(([a, b]) =>
    parts.push(beam(at(a, roofH(a) - 1.2), at(b, roofH(b) - 0.4), 0.2, 0.06)),
  );
  [-1, 1].forEach((s) => {
    const d = RIDGE_D + s * MONITOR.half;
    parts.push(beam(at(d, roofH(d)), at(d, monitorH), 0.1));
    parts.push(beam(at(d, monitorH), at(RIDGE_D, monitorH + MONITOR.cap), 0.09, 0.12));
  });
  const g = merge(parts);
  g.translate(0, 0, -at(0, 0).z); // keep z relative so the frame can be carried
  return { geometry: g, z: at(0, 0).z };
}

function memberSet(list, material) {
  const mesh = instanced(new THREE.BoxGeometry(1, 1, 1), material, list.length);
  const dummy = new THREE.Object3D();
  const anim = new InstanceAnim(mesh, list.length, (i, t) => {
    const { a, b, w, h } = list[i];
    const k = Math.max(0.001, outCubic(staggered(t, i, list.length, 0.3)));
    dummy.position.copy(a).lerp(b, k / 2);
    dummy.lookAt(b);
    dummy.scale.set(w, h, a.distanceTo(b) * k);
    if (k <= 0.001) dummy.scale.setScalar(0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  return { mesh, anim };
}

export function createSteel(crane) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: COLORS.steel, metalness: 0.4, roughness: 0.48, emissive: 0x141a20 });
  const concrete = new THREE.MeshStandardMaterial({ color: COLORS.concrete, roughness: 0.9 });
  const dummy = new THREE.Object3D();

  const stations = [];
  GRID.forEach((_, i) => {
    columnsOf(i).forEach((d) => {
      const p = P(frameG(i, d), d, 0);
      // Columns on a wall line stand just inside it, so they never show through the cladding
      const inset = 0.2;
      if (d === 0) p.x -= inset;
      if (d === frameW(i)) p.x += inset;
      if (i === 0) p.z -= inset;
      if (i === LAST || (i === 4 && d >= 45.13)) p.z += inset;
      if (i === LAST - 1 && d === frameW(i)) p.z += 0.4; // this frame ends on the angled wall
      stations.push({ x: p.x, z: p.z, h: (roofH(d) - 0.35) * S });
    });
  });

  const pads = instanced(box(0.95, 1.1, 0.95, 0, -0.2, 0), concrete, stations.length);
  const padAnim = new InstanceAnim(pads, stations.length, (i, t) => {
    const k = outCubic(staggered(t, i, stations.length, 0.3));
    dummy.position.set(stations[i].x, lerp(-1.6, 0, k), stations[i].z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
  });
  group.add(pads);

  // Floor slab in the true shape of the plot, poured along the building
  const corners = [[0, 0], [endG(0), 0], [endG(frameW(LAST)), frameW(LAST)], [GRID[4], 45.13], [GRID[4], 57.455], [0, 57.455]];
  const shape = new THREE.Shape(corners.map(([g, d]) => new THREE.Vector2(P(g, d, 0).x, -P(g, d, 0).z)));
  const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const zMax = P(0, 0, 0).z;
  const slabClip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const slab = new THREE.Mesh(
    slabGeo,
    new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.72, clippingPlanes: [slabClip], clipShadows: true }),
  );
  slab.receiveShadow = true;
  group.add(slab);

  // Columns, cut to meet the 1:10 rafters
  const columns = instanced(iSection(1, 0.46, 0.28, 0.05, 0.06), steel, stations.length);
  const columnAnim = new InstanceAnim(columns, stations.length, (i, t) => {
    const k = staggered(t, i, stations.length, 0.22);
    dummy.position.set(stations[i].x, 0.3, stations[i].z);
    dummy.scale.set(1, Math.max(0.001, outBack(k, 0.9)) * (stations[i].h - 0.3), 1);
    if (k <= 0) dummy.scale.setScalar(0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    columns.setMatrixAt(i, dummy.matrix);
  });
  group.add(columns);

  const mezz = memberSet(mezzanineMembers(), steel);
  group.add(mezz.mesh);

  // Deck and slab strips, 1.5 m at a time
  const strips = [];
  MEZZ.forEach((m) => {
    for (let g = m.g0 + 0.75; g < m.g1; g += 1.5) {
      // Measured at the strip's tighter edge, so its corners stay inside the angled walls
      const d1 = Math.min(m.d1, g <= GRID[4] ? m.d1 : farD(g - 0.75) - 0.2, (GRID[LAST] - g - 0.75) / SKEW - 1);
      if (d1 - m.d0 > 1 && g >= startG(m.d0)) strips.push({ g, d0: m.d0, d1, h: m.h });
    }
  });
  const deck = instanced(
    new THREE.BoxGeometry(1, 0.08, 1.46 * S),
    new THREE.MeshStandardMaterial({ color: 0xaab0b4, metalness: 0.45, roughness: 0.5 }),
    strips.length,
  );
  const deckAnim = new InstanceAnim(deck, strips.length, (i, t) => {
    const s = strips[i];
    const k = outCubic(staggered(t, i, strips.length, 0.12));
    const a = P(s.g, s.d0, s.h);
    const b = P(s.g, s.d1, s.h);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.position.y += (1 - k) * 2;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(Math.abs(a.x - b.x), 1, 1);
    if (k <= 0) dummy.scale.setScalar(0);
    dummy.updateMatrix();
    deck.setMatrixAt(i, dummy.matrix);
  });
  group.add(deck);

  // Rafters: stacked beyond the office end, lifted to their grid lines one by one
  const frames = GRID.map((_, i) => {
    const { geometry, z } = rafterGeometry(i);
    const mesh = new THREE.Mesh(geometry, steel);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.z = z;
    group.add(mesh);
    return mesh;
  });
  const eaveY = 13.1 * S;

  const carry = (i, t) => {
    const s = stackZ(i);
    const f = frames[i].userData.z;
    const rest = 0.4 - eaveY + 0.8;
    if (t < 0.2) return { y: lerp(rest, CLEAR_Y - eaveY, smooth(t / 0.2)), z: s };
    if (t < 0.6) return { y: CLEAR_Y - eaveY, z: lerp(s, f, smooth((t - 0.2) / 0.4)) };
    if (t < 0.8) return { y: lerp(CLEAR_Y - eaveY, 0, smooth((t - 0.6) / 0.2)), z: f };
    return { y: 0, z: f };
  };

  const crownA = new THREE.Vector3();
  const crownB = new THREE.Vector3();
  const liftFrames = (t) => {
    const x = t * N;
    const active = Math.min(LAST, Math.floor(x));
    const lt = t >= 1 ? 1 : x - active;
    frames.forEach((mesh, i) => {
      const pose = i < active ? { y: 0, z: mesh.userData.z } : carry(i, i > active ? 0 : lt);
      mesh.position.set(0, pose.y, pose.z);
    });
    const pose = carry(active, lt);
    const top = pose.y + eaveY;
    crane.aim(0, top + SLING, pose.z);
    crownA.set(-8, top + 1, pose.z);
    crownB.set(12, top + 1, pose.z);
    crane.slings(lt < 0.8 && t < 1, crownA, crownB);
  };

  const purlins = memberSet(purlinMembers(), steel);
  const rails = memberSet(wallMembers(), steel);
  group.add(purlins.mesh, rails.mesh);

  return {
    group,
    update(p) {
      padAnim.update(seg(p, TL.pads));

      const slabT = smooth(seg(p, TL.slab));
      slab.visible = slabT > 0;
      slabClip.constant = lerp(-zMax - 1, zMax + 1, slabT);

      columnAnim.update(seg(p, TL.columns));
      const mz = seg(p, TL.mezzanine);
      mezz.anim.update(seg(mz, [0, 0.6]));
      deckAnim.update(seg(mz, [0.45, 1]));

      const tt = seg(p, TL.trusses);
      const lifting = p > TL.columns[0];
      frames.forEach((f) => (f.visible = lifting));
      if (lifting) liftFrames(tt);
      else crane.aim(0, 16, 46);

      if (tt >= 1) {
        const k = seg(p, [TL.trusses[1], TL.craneDown[0]]);
        crane.aim(16 - k * 18, eaveY + SLING, -30 + k * 55);
        crane.slings(false);
      }

      purlins.anim.update(seg(p, TL.purlins));
      rails.anim.update(seg(p, [TL.purlins[0] + 0.01, TL.purlins[1] + 0.02]));
    },
  };
}
