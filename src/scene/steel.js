import * as THREE from 'three';
import { B, COLORS, TL } from './config.js';
import {
  columnLinesX,
  frameZ,
  mezzanineMembers,
  monitorEave,
  purlinStations,
  roofY,
  wallMembers,
} from './structure.js';
import {
  beam,
  box,
  iSection,
  InstanceAnim,
  instanced,
  lerp,
  merge,
  outBack,
  outCubic,
  seg,
  smooth,
  staggered,
} from './util.js';

const CLEAR_Y = B.eave + B.rise + 7;
const SLING = B.rise + 6;
const stackZ = (i) => 40 + (B.lines - 1 - i) * 2;

// One full-width portal rafter with haunches and the ridge ventilator frame (y measured from the eave)
function rafterGeometry() {
  const v = (x, y) => new THREE.Vector3(x, y, 0);
  const rel = (x) => roofY(x) - B.eave;
  const parts = [];
  const m = B.monitor;
  const top = monitorEave - B.eave;
  [-1, 1].forEach((s) => {
    const eave = v(s * B.halfX, 0);
    const ridge = v(0, B.rise);
    parts.push(beam(eave, ridge, 0.09, 0.62));
    [0.32, -0.32].forEach((d) => parts.push(beam(v(eave.x, d), v(0, B.rise + d), 0.36, 0.07)));
    parts.push(beam(v(s * B.halfX, -1.15), v(s * (B.halfX - 5), rel(B.halfX - 5) - 0.32), 0.34, 0.09));
    parts.push(beam(v(s * m.half, rel(m.half)), v(s * m.half, top), 0.16));
    parts.push(beam(v(s * m.half, top), v(0, top + m.rise), 0.14, 0.2));
  });
  return merge(parts);
}

// Straight members that draw themselves in one after another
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

function carry(i, t) {
  const s = stackZ(i);
  const f = frameZ(i);
  if (t < 0.2) return { y: lerp(1.3, CLEAR_Y, smooth(t / 0.2)), z: s };
  if (t < 0.6) return { y: CLEAR_Y, z: lerp(s, f, smooth((t - 0.2) / 0.4)) };
  if (t < 0.8) return { y: lerp(CLEAR_Y, B.eave, smooth((t - 0.6) / 0.2)), z: f };
  return { y: B.eave, z: f };
}

export function createSteel(crane) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: COLORS.steel, metalness: 0.4, roughness: 0.48, emissive: 0x141a20 });
  const concrete = new THREE.MeshStandardMaterial({ color: COLORS.concrete, roughness: 0.9 });
  const dummy = new THREE.Object3D();

  const stations = [];
  columnLinesX.forEach((x, row) => {
    for (let i = 0; i < B.lines; i++) stations.push({ x, z: frameZ(i), i, row });
  });
  stations.sort((a, b) => a.i - b.i || a.row - b.row);

  // Foundation pedestals
  const padGeo = box(1.9, 1.9, 1.9, 0, -0.26, 0);
  const pads = instanced(padGeo, concrete, stations.length);
  const padAnim = new InstanceAnim(pads, stations.length, (i, t) => {
    const k = outCubic(staggered(t, i, stations.length, 0.3));
    dummy.position.set(stations[i].x, lerp(-2.2, 0, k), stations[i].z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
  });
  group.add(pads);

  // Floor slab, poured along the building
  const slabClip = new THREE.Plane(new THREE.Vector3(0, 0, -1), -B.halfZ - 2);
  const slabMat = new THREE.MeshStandardMaterial({
    color: 0x8d8a82,
    roughness: 0.72,
    clippingPlanes: [slabClip],
    clipShadows: true,
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(B.halfX * 2 + 1.6, 0.34, B.halfZ * 2 + 1.6), slabMat);
  slab.position.y = 0.17;
  slab.receiveShadow = true;
  group.add(slab);

  // Columns, cut to meet the sloping rafters
  const columnGeo = iSection(1, 0.66, 0.38, 0.06, 0.08);
  const columns = instanced(columnGeo, steel, stations.length);
  const columnAnim = new InstanceAnim(columns, stations.length, (i, t) => {
    const k = staggered(t, i, stations.length, 0.22);
    const h = roofY(stations[i].x) - 0.3 - 0.69;
    dummy.position.set(stations[i].x, 0.69, stations[i].z);
    dummy.scale.set(1, Math.max(0.001, outBack(k, 0.9)) * h, 1);
    if (k <= 0) dummy.scale.setScalar(0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    columns.setMatrixAt(i, dummy.matrix);
  });
  group.add(columns);

  // Mezzanine: beams, joists and handrail, then profiled deck laid strip by strip
  const mezz = memberSet(mezzanineMembers(), steel);
  group.add(mezz.mesh);
  const deckParts = [box(0.98, 0.06, B.halfX, 0, 0, 0)];
  for (let r = -2; r <= 2; r++) deckParts.push(box(0.05, 0.05, B.halfX, r * 0.2, 0.05, 0));
  const deckGeo = merge(deckParts).rotateY(Math.PI / 2);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xaab0b4, metalness: 0.5, roughness: 0.45 });
  const deckCount = B.halfZ * 2;
  const deck = instanced(deckGeo, deckMat, deckCount);
  const deckAnim = new InstanceAnim(deck, deckCount, (i, t) => {
    const k = outCubic(staggered(t, i, deckCount, 0.12));
    dummy.position.set(-B.halfX / 2, B.mezzH + 0.1 + (1 - k) * 2.5, -B.halfZ + i + 0.5);
    dummy.scale.setScalar(k > 0 ? 1 : 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    deck.setMatrixAt(i, dummy.matrix);
  });
  group.add(deck);

  // Trusses: stacked in front of the building, lifted to their frame line in pairs
  const trusses = instanced(rafterGeometry(), steel, B.lines);
  trusses.visible = false;
  group.add(trusses);
  const setFrame = (i, y, z, sway = 0) => {
    dummy.position.set(0, y, z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, sway, 0);
    dummy.updateMatrix();
    trusses.setMatrixAt(i, dummy.matrix);
  };

  const crownA = new THREE.Vector3();
  const crownB = new THREE.Vector3();
  const liftTrusses = (t) => {
    const n = B.lines;
    const x = t * n;
    const active = Math.min(n - 1, Math.floor(x));
    const lt = t >= 1 ? 1 : x - active;
    for (let i = 0; i < n; i++) {
      if (i < active) {
        setFrame(i, B.eave, frameZ(i));
      } else if (i > active) {
        setFrame(i, 1.3, stackZ(i));
      } else {
        const pose = carry(i, lt);
        setFrame(i, pose.y, pose.z, Math.sin(lt * 9) * 0.012 * (1 - smooth(seg(lt, [0.55, 0.8]))));
      }
    }
    trusses.instanceMatrix.needsUpdate = true;

    // Hook follows the live lift, then travels back to the stack for the next pair
    const pose = carry(active, lt);
    let hx = 0;
    let hy = pose.y + SLING;
    let hz = pose.z;
    const holding = lt < 0.8;
    if (!holding) {
      const r = smooth((lt - 0.8) / 0.2);
      const next = Math.min(n - 1, active + 1);
      const nextPose = t >= 1 ? pose : carry(next, 0);
      hy = lerp(B.eave + SLING, nextPose.y + SLING, r);
      hz = lerp(pose.z, nextPose.z, r);
      if (t >= 1) hx = lerp(0, 16, r);
    }
    crane.aim(hx, hy, hz);
    crownA.set(-11, pose.y + B.rise / 2, pose.z);
    crownB.set(11, pose.y + B.rise / 2, pose.z);
    crane.slings(holding && t < 1, crownA, crownB);
  };

  // Purlins run the length of the building; side rails and bracing follow
  const purlinItems = purlinStations().sort((a, b) => a.y - b.y);
  const purlinGeo = new THREE.BoxGeometry(0.14, 0.2, B.halfZ * 2);
  purlinGeo.translate(0, 0, B.halfZ);
  const purlins = instanced(purlinGeo, steel, purlinItems.length);
  const purlinAnim = new InstanceAnim(purlins, purlinItems.length, (i, t) => {
    const k = outCubic(staggered(t, i, purlinItems.length, 0.4));
    dummy.position.set(purlinItems[i].x, purlinItems[i].y, -B.halfZ);
    dummy.scale.set(1, 1, Math.max(0.001, k));
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    purlins.setMatrixAt(i, dummy.matrix);
  });
  group.add(purlins);
  const rails = memberSet(wallMembers(), steel);
  group.add(rails.mesh);

  return {
    group,
    update(p) {
      padAnim.update(seg(p, TL.pads));

      const slabT = smooth(seg(p, TL.slab));
      slab.visible = slabT > 0;
      slabClip.constant = lerp(-B.halfZ - 1.6, B.halfZ + 1.6, slabT);

      columnAnim.update(seg(p, TL.columns));
      const mz = seg(p, TL.mezzanine);
      mezz.anim.update(seg(mz, [0, 0.6]));
      deckAnim.update(seg(mz, [0.45, 1]));

      const tt = seg(p, TL.trusses);
      trusses.visible = p > TL.columns[0];
      if (trusses.visible) liftTrusses(tt);
      else crane.aim(0, 16, 46);

      if (tt >= 1) {
        // Time-lapse slew while the crew sheets the roof
        const k = seg(p, [TL.trusses[1], TL.craneDown[0]]);
        crane.aim(16 - k * 18, B.eave + SLING, frameZ(B.lines - 1) + k * 34);
        crane.slings(false);
      }

      purlinAnim.update(seg(p, TL.purlins));
      rails.anim.update(seg(p, [TL.purlins[0] + 0.01, TL.purlins[1] + 0.02]));
    },
  };
}
