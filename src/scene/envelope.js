import * as THREE from 'three';
import { B, COLORS, DOCKS, TL } from './config.js';
import { insideDock, monitorEave, roofY } from './structure.js';
import {
  beam,
  box,
  InstanceAnim,
  instanced,
  merge,
  outCubic,
  random,
  seg,
  smooth,
  staggered,
} from './util.js';

const EAVE_X = B.halfX + 0.5;
const INNER_X = B.monitor.half + 0.15;
const SLOPE = Math.atan(B.rise / B.halfX);
const SLOPE_LEN = (EAVE_X - INNER_X) / Math.cos(SLOPE);
const MID_X = (EAVE_X + INNER_X) / 2;

// A 1 m wide ribbed strip running up the +X roof slope
function sheetGeometry() {
  const parts = [box(SLOPE_LEN, 0.05, 1.0, 0, 0, 0)];
  [-0.33, 0, 0.33].forEach((z) => parts.push(box(SLOPE_LEN, 0.07, 0.06, 0, 0.05, z)));
  return merge(parts).rotateZ(-SLOPE).translate(MID_X, roofY(MID_X) + 0.58, 0);
}

// Silver insulation seen from inside, with a joint line between rolls
function linerGeometry() {
  return box(SLOPE_LEN, 0.02, 0.94, 0, 0, 0).rotateZ(-SLOPE).translate(MID_X, roofY(MID_X) + 0.53, 0);
}

function blockTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rand = random(5);
  ctx.fillStyle = '#6f6b63';
  ctx.fillRect(0, 0, 128, 256);
  for (let row = 0; row < 16; row++) {
    for (let col = -1; col < 3; col++) {
      const v = 150 + rand() * 30;
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
      ctx.fillRect(col * 64 + (row % 2 ? 32 : 0) + 1, row * 16 + 1, 62, 14);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 6;
  return t;
}

export function logoShapes() {
  const left = [
    [[0, 0], [562, 0], [562, 68], [69, 68], [69, 137], [0, 137]],
    [[0, 207], [69, 207], [69, 276], [485, 276], [485, 704], [416, 704], [416, 344], [0, 344]],
    [[417, 772], [486, 772], [486, 1129], [562, 1129], [562, 1198], [417, 1198]],
  ];
  const size = 1197;
  const shapes = [];
  left.forEach((poly) => {
    [false, true].forEach((mirror) => {
      const pts = poly.map(([x, y]) => new THREE.Vector2((mirror ? size - x : x) / size - 0.5, 0.5 - y / size));
      shapes.push(new THREE.Shape(pts));
    });
  });
  return shapes;
}

export function createEnvelope(renderer, tier) {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const rand = random(11);
  const { halfX: X, halfZ: Z, eave, wallH } = B;

  // Roof sheets and their insulation, laid strip by strip on both slopes
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.42 });
  const linerMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd6,
    metalness: 0.35,
    roughness: 0.5,
    emissive: 0x41464d,
  });
  const count = Z * 2;
  const sheetItems = [];
  [0, Math.PI].forEach((rot, side) => {
    for (let k = 0; k < count; k++) {
      sheetItems.push({ rot, side, k, z: -Z + k + 0.5, order: k + side * 10, tint: 0.93 + rand() * 0.12 });
    }
  });
  sheetItems.sort((a, b) => a.order - b.order);
  const sheets = instanced(sheetGeometry(), roofMat, sheetItems.length);
  const liners = instanced(linerGeometry(), linerMat, sheetItems.length, { cast: false });
  const roofColor = new THREE.Color(COLORS.roof);
  const tinted = new THREE.Color();
  sheetItems.forEach((s, i) => sheets.setColorAt(i, tinted.copy(roofColor).multiplyScalar(s.tint)));
  const sheetProgress = (t, i) => outCubic(staggered(t, i, sheetItems.length, 0.1));
  const placeSheet = (mesh, i, t) => {
    const k = sheetProgress(t, i);
    dummy.position.set(0, (1 - k) * 6, sheetItems[i].z);
    dummy.rotation.set(0, sheetItems[i].rot, 0);
    dummy.scale.set(1, 1, 1);
    if (k <= 0) dummy.scale.setScalar(0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  const sheetAnim = new InstanceAnim(sheets, sheetItems.length, (i, t) => placeSheet(sheets, i, t));
  const linerAnim = new InstanceAnim(liners, sheetItems.length, (i, t) => placeSheet(liners, i, t));
  group.add(sheets, liners);

  // Skylights: a pair of translucent panels on each slope in every bay
  const lights = [];
  sheetItems.forEach((s, i) => {
    const inBay = s.k % B.bay;
    if (inBay === 3 || inBay === 4) lights.push({ ...s, i });
  });
  const lightShape = (y) => box(4.2, 0.03, 0.94, 0, 0, 0).rotateZ(-SLOPE).translate(12, roofY(12) + y, 0);
  const skyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.3, 1.32), toneMapped: false });
  const roofLightMat = new THREE.MeshStandardMaterial({ color: 0xdfe9ee, roughness: 0.25, emissive: 0x2a3033 });
  const lightAnims = [
    [lightShape(0.5), skyMat],
    [lightShape(0.69), roofLightMat],
  ].map(([geo, mat]) => {
    const mesh = instanced(geo, mat, lights.length, { cast: false, receive: false });
    group.add(mesh);
    return new InstanceAnim(mesh, lights.length, (n, t) => {
      const l = lights[n];
      const k = sheetProgress(t, l.i);
      dummy.position.set(0, (1 - k) * 6, l.z);
      dummy.rotation.set(0, l.rot, 0);
      dummy.scale.setScalar(k > 0 ? 1 : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
    });
  });

  // Walls in 1 m strips: block work at the base (left open at the docks), ribbed sheet above
  const strips = [];
  for (let k = 0; k < Z * 2; k++) strips.push({ x: X, z: -Z + k + 0.5, ry: Math.PI / 2 });
  for (let k = X * 2 - 1; k >= 0; k--) strips.push({ x: -X + k + 0.5, z: Z, ry: 0 });
  for (let k = Z * 2 - 1; k >= 0; k--) strips.push({ x: -X, z: -Z + k + 0.5, ry: -Math.PI / 2 });
  for (let k = 0; k < X * 2; k++) strips.push({ x: -X + k + 0.5, z: -Z, ry: Math.PI });
  const base = strips.filter((p) => !insideDock(p.x, p.z));

  const wallSet = (geo, mat, list, lift) => {
    const mesh = instanced(geo, mat, list.length);
    group.add(mesh);
    const anim = new InstanceAnim(mesh, list.length, (i, t) => {
      const p = list[i];
      const k = outCubic(staggered(t, i, list.length, 0.16));
      dummy.position.set(p.x, lift, p.z);
      dummy.rotation.set(0, p.ry, 0);
      dummy.scale.set(1, Math.max(0.001, k), 1);
      if (k <= 0) dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    return { mesh, anim };
  };

  const blockMat = new THREE.MeshStandardMaterial({ map: blockTexture(), roughness: 0.92 });
  const blocks = wallSet(new THREE.BoxGeometry(1.0, wallH, 0.34).translate(0, wallH / 2, 0), blockMat, base, 0);
  const cladH = eave - wallH;
  const clad = [box(1.0, cladH, 0.1, 0, cladH / 2, 0.22, COLORS.cladding)];
  [-0.33, 0, 0.33].forEach((x) => clad.push(box(0.09, cladH, 0.06, x, cladH / 2, 0.29, 0xc4c6c3)));
  clad.push(box(1.02, 0.3, 0.16, 0, cladH - 0.15, 0.26, 0x4a5258));
  clad.push(box(1.02, 0.14, 0.18, 0, 0.07, 0.26, 0x4a5258));
  const cladMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 });
  const cladding = wallSet(merge(clad), cladMat, strips, wallH);

  // High-level daylight strip, lit from inside at dusk
  const glowGeo = box(0.96, 0.8, 0.05, 0, eave - 1.5, 0.34);
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.7), transparent: true, opacity: 0, toneMapped: false });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb4bd, metalness: 0.4, roughness: 0.2 });
  const glow = instanced(glowGeo, glowMat, strips.length, { cast: false, receive: false });
  const glass = instanced(box(0.96, 0.8, 0.04, 0, eave - 1.5, 0.31), glassMat, strips.length, { cast: false });
  strips.forEach((p, i) => {
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, p.ry, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    glow.setMatrixAt(i, dummy.matrix);
    glass.setMatrixAt(i, dummy.matrix);
  });
  group.add(glow, glass);

  // Gable sheets, gutters and barge flashing
  const fascia = new THREE.Group();
  const gableMat = new THREE.MeshStandardMaterial({ color: COLORS.cladding, roughness: 0.55, metalness: 0.2 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x4a5258, roughness: 0.5, metalness: 0.4 });
  const gables = [];
  const trims = [];
  [-1, 1].forEach((side) => {
    const s = new THREE.Shape();
    s.moveTo(-X, eave);
    s.lineTo(X, eave);
    s.lineTo(0, eave + B.rise + 0.5);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
    g.translate(0, 0, side > 0 ? Z + 0.18 : -Z - 0.3);
    gables.push(g);
    const z = side * (Z + 0.3);
    [-1, 1].forEach((h) =>
      trims.push(beam(new THREE.Vector3(h * EAVE_X, roofY(EAVE_X) + 0.55, z), new THREE.Vector3(h * INNER_X, roofY(INNER_X) + 0.55, z), 0.25, 0.45)),
    );
  });
  [-1, 1].forEach((h) => trims.push(box(0.35, 0.35, Z * 2 + 0.8, h * (X + 0.55), eave + 0.35, 0)));
  const gableMesh = new THREE.Mesh(merge(gables), gableMat);
  const trimMesh = new THREE.Mesh(merge(trims), trimMat);
  gableMesh.castShadow = gableMesh.receiveShadow = trimMesh.castShadow = true;
  fascia.add(gableMesh, trimMesh);
  group.add(fascia);

  // Ridge ventilator roof, closing from one end to the other
  const m = B.monitor;
  const capSlope = Math.atan(m.rise / m.half);
  const capLen = (m.half + 0.5) / Math.cos(capSlope);
  const capParts = [-1, 1].map((h) =>
    box(capLen, 0.09, Z * 2, 0, 0, Z)
      .rotateZ(-h * capSlope)
      .translate((h * (m.half + 0.5)) / 2, monitorEave + m.rise / 2 + 0.12, 0),
  );
  const capMat = new THREE.MeshStandardMaterial({ color: COLORS.roof, metalness: 0.55, roughness: 0.42 });
  const cap = new THREE.Mesh(merge(capParts), capMat);
  cap.position.z = -Z;
  cap.castShadow = true;
  group.add(cap);

  // Loading dock shutters
  const shutterGeos = [];
  DOCKS.forEach((d) => {
    for (let r = 0; r < 9; r++) shutterGeos.push(box(0.12, wallH / 9 - 0.05, 10, X - 0.2, ((r + 0.5) * wallH) / 9, d));
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x4b5259,
    roughness: 0.55,
    metalness: 0.4,
    emissive: new THREE.Color(1.5, 0.95, 0.42),
    emissiveIntensity: 0,
  });
  const shutters = new THREE.Mesh(merge(shutterGeos), shutterMat);
  group.add(shutters);

  // Canopy sheeting over the steel cantilevers
  const tilt = Math.atan(0.06);
  const side = box(B.canopyOut + 0.2, 0.09, Z * 2 + 0.4, 0, 0, 0)
    .rotateZ(tilt)
    .translate(X + B.canopyOut / 2 + 0.2, B.canopyY + 0.45 + B.canopyOut * 0.03, 0);
  const front = box(X + 0.4, 0.09, 4.2, 0, 0, 0).rotateX(-0.07).translate(X / 2, 8.72, Z + 2.2);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x929ca4, metalness: 0.55, roughness: 0.42 });
  const canopies = new THREE.Mesh(merge([side, front]), canopyMat);
  canopies.castShadow = canopies.receiveShadow = true;
  group.add(canopies);

  // Studio mark mounted on the front gable, lit at dusk
  const logoMat = new THREE.MeshStandardMaterial({
    color: COLORS.gold,
    metalness: 0.7,
    roughness: 0.34,
    emissive: new THREE.Color(1.0, 0.62, 0.08),
    emissiveIntensity: 0,
  });
  const logoGeo = merge(
    logoShapes().map((s) => new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 1 })),
  );
  const logo = new THREE.Mesh(logoGeo, logoMat);
  logo.scale.set(3.4, 3.4, 1.6);
  logo.position.set(0, eave + 1.9, Z + 0.34);
  group.add(logo);

  const anchors = { logo: logo.position.clone() };

  return {
    group,
    anchors,
    update(p) {
      const rt = seg(p, TL.roof);
      sheetAnim.update(rt);
      linerAnim.update(rt);
      lightAnims.forEach((a) => a.update(rt));

      const ct = smooth(seg(p, [TL.roof[0] + 0.02, TL.roof[1] + 0.008]));
      cap.visible = ct > 0;
      cap.scale.z = Math.max(0.001, ct);

      const wt = seg(p, TL.walls);
      blocks.anim.update(seg(wt, [0, 0.6]));
      cladding.anim.update(seg(wt, [0.3, 1]));
      glass.visible = glow.visible = wt >= 1;

      const f = outCubic(seg(p, TL.fascia));
      fascia.visible = f > 0.5;
      logo.visible = f > 0.95;
      shutters.visible = wt > 0.7;

      const c = outCubic(seg(p, TL.canopy));
      canopies.visible = c > 0;
      canopies.scale.z = Math.max(0.001, c);

      const dusk = smooth(seg(p, [TL.dusk[0] + 0.02, TL.dusk[1]]));
      glowMat.opacity = dusk;
      glow.visible = glow.visible && dusk > 0;
      shutterMat.emissiveIntensity = dusk * 0.9;
      logoMat.emissiveIntensity = dusk * 2.4;
    },
  };
}
