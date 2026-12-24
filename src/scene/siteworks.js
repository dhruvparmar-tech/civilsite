import * as THREE from 'three';
import { B, COLORS, DOCKS, PLOT, ROAD, TL } from './config.js';
import {
  beam,
  box,
  InstanceAnim,
  instanced,
  lerp,
  merge,
  outBack,
  outCubic,
  paint,
  random,
  roundedPath,
  seg,
  smooth,
  staggered,
} from './util.js';

const roadX = PLOT.x + ROAD.width / 2;
const roadZ = PLOT.z + ROAD.width / 2;
const LONG = 1400;

function paverTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const rand = random(3);
  ctx.fillStyle = '#85837c';
  ctx.fillRect(0, 0, 256, 256);
  const w = 16;
  const h = 8;
  for (let y = 0; y < 256 / h; y++) {
    for (let x = -1; x < 256 / w + 1; x++) {
      const v = 140 + rand() * 18;
      ctx.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
      ctx.fillRect(x * w + (y % 2 ? w / 2 : 0) + 0.5, y * h + 0.5, w - 1, h - 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.09, 0.09);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 6;
  return t;
}

function makeTruck(cab, cargo) {
  const parts = [];
  const wheel = (x, z) =>
    paint(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 12).rotateZ(Math.PI / 2).translate(x, 0.52, z), 0x18191b);
  parts.push(box(2.5, 2.3, 2.1, 0, 2.05, 5.0, cab));
  parts.push(box(2.42, 0.62, 2.14, 0, 2.5, 5.0, 0x1a2730));
  parts.push(box(2.5, 0.5, 2.3, 0, 0.75, 5.0, 0x222326));
  parts.push(box(2.0, 0.28, 12, 0, 1.06, -1.2, 0x2a2b2e));
  parts.push(box(2.5, 2.7, 9.6, 0, 2.6, -2.2, cargo));
  [-1.1, 1.1].forEach((x) => {
    [5, 1.4, -4.8, -6.1].forEach((z) => parts.push(wheel(x, z)));
  });
  return merge(parts).scale(0.65, 0.65, 0.65);
}

function makeCar(body) {
  const parts = [
    box(1.85, 0.62, 4.4, 0, 0.72, 0, body),
    box(1.6, 0.56, 2.2, 0, 1.28, -0.15, 0x1b2730),
    box(1.64, 0.1, 2.0, 0, 1.56, -0.15, body),
  ];
  [-0.9, 0.9].forEach((x) => {
    [-1.35, 1.35].forEach((z) =>
      parts.push(paint(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10).rotateZ(Math.PI / 2).translate(x, 0.36, z), 0x18191b)),
    );
  });
  return merge(parts).scale(0.65, 0.65, 0.65);
}

function roundTree() {
  const rand = random(21);
  const blobs = [
    [0, 1.25, 0, 1],
    [0.62, 0.95, 0.2, 0.68],
    [-0.5, 0.9, 0.42, 0.7],
    [-0.12, 0.92, -0.62, 0.66],
    [0.1, 1.85, 0.08, 0.62],
  ].map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = 0.92 + rand() * 0.16;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
    }
    g.translate(x, y, z);
    return g;
  });
  const g = merge(blobs);
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const shade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = 0.5 + 0.5 * Math.min(1, Math.max(0, (pos.getY(i) - 0.3) / 1.9));
    shade[i * 3] = shade[i * 3 + 1] = shade[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  return g;
}

function palmCrown() {
  const fronds = [];
  const blades = 10;
  for (let f = 0; f < blades; f++) {
    const yaw = (f / blades) * Math.PI * 2;
    const droop = 0.75 + (f % 3) * 0.26;
    const pos = [];
    const idx = [];
    const M = 6;
    for (let i = 0; i <= M; i++) {
      const u = i / M;
      const r = u * 3.6;
      const y = 0.9 * Math.sin(u * 1.7) - droop * u * u * 2.1;
      const w = 0.44 * Math.sin(Math.min(1, u * 1.1) * Math.PI) + 0.04;
      pos.push(r, y, -w, r, y + 0.1, 0, r, y, w);
    }
    for (let i = 0; i < M; i++) {
      const a = i * 3;
      const b = a + 3;
      idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.rotateY(yaw);
    fronds.push(g);
  }
  return merge(fronds);
}

function softDisc(size = 128, core = '#fff') {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, core);
  g.addColorStop(0.28, 'rgba(255,255,255,.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function createSiteworks(tier) {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const rand = random(5);
  const scale = tier === 'low' ? 0.6 : 1;

  // Paving inside the plot, laid in a sweep
  const paveClip = new THREE.Plane(new THREE.Vector3(1, 0, 0), PLOT.x + 2);
  paveClip.constant = -PLOT.x - 2;
  const paveShape = new THREE.Shape(roundedPath(PLOT.x, PLOT.z, 12, 3).map((p) => new THREE.Vector2(p.x, p.z)));
  const paveGeo = new THREE.ShapeGeometry(paveShape, 2);
  paveGeo.rotateX(Math.PI / 2);
  const pavePos = paveGeo.attributes.position;
  const uv = paveGeo.attributes.uv;
  for (let i = 0; i < pavePos.count; i++) uv.setXY(i, pavePos.getX(i), pavePos.getZ(i));
  const pave = new THREE.Mesh(
    paveGeo,
    new THREE.MeshStandardMaterial({
      map: paverTexture(),
      roughness: 0.92,
      side: THREE.DoubleSide,
      clippingPlanes: [paveClip],
    }),
  );
  pave.position.y = 0.09;
  pave.receiveShadow = true;
  group.add(pave);

  // Road carriageways with kerbs and markings
  const roads = new THREE.Group();
  const asphalt = new THREE.MeshStandardMaterial({ color: COLORS.asphalt, roughness: 0.86 });
  const roadParts = [
    new THREE.BoxGeometry(LONG, 0.1, ROAD.width).translate(0, 0.02, roadZ),
    new THREE.BoxGeometry(ROAD.width, 0.1, LONG).translate(roadX, 0.02, 0),
  ];
  const roadMesh = new THREE.Mesh(merge(roadParts), asphalt);
  roadMesh.receiveShadow = true;
  roads.add(roadMesh);

  const foot = new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.9 });
  const farZ = roadZ + ROAD.width / 2 + ROAD.foot / 2;
  const farX = roadX + ROAD.width / 2 + ROAD.foot / 2;
  const footMesh = new THREE.Mesh(
    merge([
      new THREE.BoxGeometry(LONG, 0.2, ROAD.foot).translate(0, 0.05, farZ),
      new THREE.BoxGeometry(ROAD.foot, 0.2, LONG).translate(farX, 0.05, 0),
    ]),
    foot,
  );
  footMesh.receiveShadow = true;
  roads.add(footMesh);

  const paint3 = new THREE.MeshBasicMaterial({ color: 0xe9c14a });
  const dashes = [];
  for (let s = -LONG / 2; s < LONG / 2; s += 11) {
    if (Math.abs(s - roadX) > ROAD.width) dashes.push(box(4.5, 0.02, 0.24, s, 0.085, roadZ));
    if (Math.abs(s - roadZ) > ROAD.width) dashes.push(box(0.24, 0.02, 4.5, roadX, 0.085, s));
  }
  const edge = (w, d, x, z) => dashes.push(box(w, 0.02, d, x, 0.085, z));
  edge(LONG, 0.18, 0, roadZ - ROAD.width / 2 + 0.5);
  edge(LONG, 0.18, 0, roadZ + ROAD.width / 2 - 0.5);
  edge(0.18, LONG, roadX - ROAD.width / 2 + 0.5, 0);
  edge(0.18, LONG, roadX + ROAD.width / 2 - 0.5, 0);
  roads.add(new THREE.Mesh(merge(dashes), paint3));

  const zebra = [];
  for (let i = 0; i < 7; i++) {
    const o = -5.4 + i * 1.8;
    zebra.push(box(0.9, 0.02, 3.4, roadX + o, 0.086, roadZ - ROAD.width / 2 - 2.6 + 0));
    zebra.push(box(3.4, 0.02, 0.9, roadX - ROAD.width / 2 - 2.6, 0.086, roadZ + o));
  }
  roads.add(new THREE.Mesh(merge(zebra), new THREE.MeshBasicMaterial({ color: 0xe6e3da })));
  group.add(roads);

  // Green land behind the plot, as in the studio's own renders
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x4d6428, roughness: 1 });
  const lawn = new THREE.Mesh(
    merge([
      new THREE.BoxGeometry(150, 0.06, 420).translate(-PLOT.x - 80, 0.03, -60),
      new THREE.BoxGeometry(420, 0.06, 150).translate(-60, 0.031, -PLOT.z - 80),
    ]),
    lawnMat,
  );
  lawn.receiveShadow = true;
  group.add(lawn);

  // Hedge along the outside of the perimeter wall
  const hedgePts = roundedPath(B.outX + 1.3, B.outZ + 1.3, B.cornerR + 1.3, 1.5).filter(
    (p) => !(p.x > B.outX && DOCKS.some((d) => Math.abs(p.z - d) < 8.5)),
  );
  const hedgeGeo = new THREE.IcosahedronGeometry(1, 1);
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const hedge = instanced(hedgeGeo, hedgeMat, hedgePts.length);
  const hedgeData = hedgePts.map((p) => ({ ...p, s: 0.8 + rand() * 0.55, y: 0.5 + rand() * 0.15 }));
  const leaf = new THREE.Color();
  hedgeData.forEach((_, i) => hedge.setColorAt(i, leaf.setHSL(0.27 + rand() * 0.07, 0.42, 0.2 + rand() * 0.12)));
  const hedgeAnim = new InstanceAnim(hedge, hedgeData.length, (i, t) => {
    const p = hedgeData[i];
    const k = outBack(staggered(t, i, hedgeData.length, 0.2), 1.1);
    dummy.position.set(p.x, p.y * k, p.z);
    dummy.scale.set(p.s * k, p.s * 0.78 * k, p.s * k);
    dummy.rotation.set(0, i, 0);
    dummy.updateMatrix();
    hedge.setMatrixAt(i, dummy.matrix);
  });
  group.add(hedge);

  // Round trees behind the plot
  const treeCount = Math.round(110 * scale);
  const trees = [];
  for (let i = 0; i < treeCount; i++) {
    const back = rand() < 0.55;
    const x = back ? -PLOT.x - 12 - rand() * 120 : -PLOT.x + rand() * 180 - 70;
    const z = back ? -PLOT.z + rand() * 130 : -PLOT.z - 12 - rand() * 110;
    trees.push({ x, z, s: 3.8 + rand() * 3.4 });
  }
  const treeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, vertexColors: true });
  const canopy = instanced(roundTree(), treeMat, treeCount);
  trees.forEach((_, i) => canopy.setColorAt(i, leaf.setHSL(0.25 + rand() * 0.07, 0.42, 0.22 + rand() * 0.1)));
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 1 });
  const trunk = instanced(new THREE.CylinderGeometry(0.1, 0.16, 1.5, 6).translate(0, 0.75, 0), trunkMat, treeCount);
  const treeAnim = new InstanceAnim(canopy, treeCount, (i, t) => {
    const p = trees[i];
    const k = outBack(staggered(t, i, treeCount, 0.28), 1.2);
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(p.s * Math.max(0.001, k));
    dummy.updateMatrix();
    canopy.setMatrixAt(i, dummy.matrix);
    trunk.setMatrixAt(i, dummy.matrix);
    trunk.instanceMatrix.needsUpdate = true;
    trunk.visible = true;
  });
  group.add(canopy, trunk);

  // Palms along the front, echoing the street elevation render
  const palmSpots = [];
  for (let z = -PLOT.z + 8; z < PLOT.z - 12; z += 15) {
    if (!DOCKS.some((d) => Math.abs(z - d) < 7)) palmSpots.push([PLOT.x - 3.4, z]);
  }
  for (let x = -PLOT.x + 10; x < PLOT.x - 12; x += 16) palmSpots.push([x, PLOT.z - 3.4]);
  const crownGeo = palmCrown();
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x4f7d2e, roughness: 0.75, side: THREE.DoubleSide });
  const crowns = instanced(crownGeo, frondMat, palmSpots.length, { receive: false });
  const palmTrunks = instanced(
    new THREE.CylinderGeometry(0.17, 0.32, 8, 7).translate(0, 4, 0),
    new THREE.MeshStandardMaterial({ color: 0x6d5a45, roughness: 1 }),
    palmSpots.length,
  );
  const palmAnim = new InstanceAnim(crowns, palmSpots.length, (i, t) => {
    const [x, z] = palmSpots[i];
    const k = outBack(staggered(t, i, palmSpots.length, 0.25), 1.1);
    const h = 0.92 + (i % 3) * 0.08;
    dummy.position.set(x, 0, z);
    dummy.scale.setScalar(1);
    dummy.scale.set(Math.max(0.001, k), Math.max(0.001, k * h), Math.max(0.001, k));
    dummy.rotation.set(0, i * 1.3, 0);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 8 * k * h;
    dummy.scale.setScalar(Math.max(0.001, k) * 1.5);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    palmTrunks.instanceMatrix.needsUpdate = true;
    palmTrunks.visible = true;
  });
  group.add(crowns, palmTrunks);

  // Street lights
  const lampSpots = [];
  for (let s = -PLOT.z + 6; s < PLOT.z + 80; s += 26) lampSpots.push({ x: PLOT.x - 0.8, z: s, dir: 1 });
  for (let s = -PLOT.x + 6; s < PLOT.x - 12; s += 26) lampSpots.push({ x: s, z: PLOT.z - 0.8, dir: 2 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x2f3134, metalness: 0.6, roughness: 0.4 });
  const lampGeo = merge([
    new THREE.CylinderGeometry(0.07, 0.13, 8.6, 6).translate(0, 4.3, 0),
    beam(new THREE.Vector3(0, 8.6, 0), new THREE.Vector3(2.1, 8.9, 0), 0.08),
    box(0.8, 0.12, 0.3, 2.3, 8.86, 0),
  ]);
  const lamps = instanced(lampGeo, lampMat, lampSpots.length);
  const lampAnim = new InstanceAnim(lamps, lampSpots.length, (i, t) => {
    const l = lampSpots[i];
    const k = outCubic(staggered(t, i, lampSpots.length, 0.4));
    dummy.position.set(l.x, 0, l.z);
    dummy.rotation.set(0, l.dir === 2 ? -Math.PI / 2 : 0, 0);
    dummy.scale.set(1, Math.max(0.001, k), 1);
    dummy.updateMatrix();
    lamps.setMatrixAt(i, dummy.matrix);
  });
  group.add(lamps);

  const heads = lampSpots.map((l) =>
    l.dir === 2 ? new THREE.Vector3(l.x, 8.8, l.z + 2.3) : new THREE.Vector3(l.x + 2.3, 8.8, l.z),
  );
  const glowGeo = new THREE.BufferGeometry().setFromPoints(heads);
  const glowMat = new THREE.PointsMaterial({
    map: softDisc(),
    size: 6.5,
    color: new THREE.Color(3.2, 2.1, 0.95),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const lampGlow = new THREE.Points(glowGeo, glowMat);
  lampGlow.frustumCulled = false;
  group.add(lampGlow);

  const poolGeo = new THREE.PlaneGeometry(1, 1);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: softDisc(128, 'rgba(255,255,255,.8)'),
    color: new THREE.Color(1.1, 0.72, 0.34),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const pools = instanced(poolGeo, poolMat, heads.length, { cast: false, receive: false });
  heads.forEach((h, i) => {
    dummy.position.set(h.x, 0.14, h.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(19);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
  });
  group.add(pools);

  // Vehicles
  const vehicleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.28 });
  const parked = [
    { geo: makeTruck(0x1f7a3b, 0x1f8f45), x: B.outX + 7, z: DOCKS[0], ry: -Math.PI / 2 },
    { geo: makeTruck(0x2577c9, 0xe7e6e2), x: B.outX + 7, z: DOCKS[2], ry: -Math.PI / 2 },
  ].map((v) => {
    const m = new THREE.Mesh(v.geo, vehicleMat);
    m.position.set(v.x, 0.1, v.z);
    m.rotation.y = v.ry;
    m.castShadow = true;
    group.add(m);
    return { mesh: m, x: v.x };
  });

  const traffic = [
    { geo: makeTruck(0x2f6fbf, 0xf1efe9), axis: 'z', lane: roadX - 3.3, dir: 1, speed: 9, offset: 40 },
    { geo: makeCar(0xc2342b), axis: 'z', lane: roadX + 3.3, dir: -1, speed: 13, offset: 170 },
    { geo: makeCar(0xd98a2b), axis: 'x', lane: roadZ - 3.3, dir: -1, speed: 12, offset: 60 },
    { geo: makeTruck(0x1f7a3b, 0x1f8f45), axis: 'x', lane: roadZ + 3.3, dir: 1, speed: 8, offset: 260 },
    { geo: makeCar(0xe8e6e1), axis: 'z', lane: roadX - 3.3, dir: 1, speed: 12, offset: 330 },
  ].map((t) => {
    const m = new THREE.Mesh(t.geo, vehicleMat);
    m.castShadow = true;
    m.visible = false;
    group.add(m);
    return { ...t, mesh: m };
  });

  // Wind turbines on the horizon: the Kutch coast skyline
  const turbines = [];
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d9, roughness: 0.6 });
  const towerGeo = new THREE.CylinderGeometry(1.1, 2.3, 92, 8).translate(0, 46, 0);
  const bladeGeo = merge(
    [0, 1, 2].map((i) => {
      const g = new THREE.BoxGeometry(2.1, 44, 0.4);
      g.translate(0, 22, 0);
      g.rotateZ((i / 3) * Math.PI * 2);
      return g;
    }),
  );
  [
    [1020, -640],
    [1180, -380],
    [1240, -90],
    [860, -980],
    [-240, -1300],
    [120, -1240],
    [500, -1180],
    [-1240, 300],
    [-1280, 90],
    [-1180, -420],
  ].forEach(([x, z]) => {
    const t = new THREE.Group();
    t.add(new THREE.Mesh(towerGeo, towerMat));
    const rotor = new THREE.Mesh(bladeGeo, towerMat);
    rotor.position.set(0, 92, 2);
    t.add(rotor);
    t.position.set(x, 0, z);
    t.rotation.y = Math.atan2(-x, -z) * 0.2;
    t.userData.rotor = rotor;
    t.userData.speed = 0.5 + Math.abs(x % 7) * 0.05;
    turbines.push(t);
    group.add(t);
  });

  let trafficOn = false;

  return {
    group,
    update(p) {
      const paveT = smooth(seg(p, TL.paving));
      pave.visible = paveT > 0;
      paveClip.constant = lerp(-PLOT.x - 1, PLOT.x + 1, paveT);
      pave.material.clippingPlanes[0].normal.set(-1, 0, 0);

      const roadT = smooth(seg(p, [TL.paving[0], TL.paving[1] + 0.01]));
      roads.visible = roadT > 0;
      roads.scale.set(1, 1, 1);
      roadMesh.material.opacity = 1;
      footMesh.visible = roadT > 0.3;

      const plant = seg(p, TL.planting);
      lawn.visible = plant > 0;
      lawn.scale.setScalar(Math.max(0.001, smooth(plant)));
      hedgeAnim.update(plant);
      treeAnim.update(plant);
      palmAnim.update(seg(p, [TL.planting[0] + 0.01, TL.planting[1] + 0.01]));
      if (plant <= 0) trunk.visible = palmTrunks.visible = false;
      lampAnim.update(seg(p, TL.paving));

      const v = seg(p, TL.vehicles);
      parked.forEach(({ mesh, x }) => {
        mesh.visible = v > 0;
        mesh.position.x = x + (1 - outCubic(v)) * 46;
      });
      trafficOn = v > 0.1;
      traffic.forEach((t) => (t.mesh.visible = trafficOn));

      const dusk = smooth(seg(p, [TL.dusk[0] + 0.02, TL.dusk[1]]));
      glowMat.opacity = dusk;
      poolMat.opacity = dusk * 0.34;
      lampGlow.visible = pools.visible = dusk > 0.001;

      turbines.forEach((t) => (t.visible = p > TL.reveal[0] + 0.05));
    },
    tick(time, dt) {
      turbines.forEach((t) => {
        if (t.visible) t.userData.rotor.rotation.z = time * t.userData.speed;
      });
      if (!trafficOn) return;
      const span = 560;
      traffic.forEach((t) => {
        const s = (((time * t.speed + t.offset) % span) + span) % span;
        const d = t.dir * (s - span / 2);
        if (t.axis === 'z') {
          t.mesh.position.set(t.lane, 0.1, d);
          t.mesh.rotation.y = t.dir > 0 ? 0 : Math.PI;
        } else {
          t.mesh.position.set(d, 0.1, t.lane);
          t.mesh.rotation.y = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      });
    },
  };
}
