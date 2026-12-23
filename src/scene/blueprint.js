import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { B, COLORS, PLOT, SITE_STATION, STATION_SCALE, TL } from './config.js';
import { planSegments, wireSegments, frameZ, columnLinesX } from './structure.js';
import { outCubic, seg, smooth, staggered } from './util.js';

const hdrGold = (k) => new THREE.Color(COLORS.gold).multiplyScalar(k);

function fatLines(positions, { color = hdrGold(1.6), width = 1.2, opacity = 1, colors = null } = {}) {
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(positions);
  if (colors) geometry.setColors(colors);
  const material = new LineMaterial({
    color: colors ? 0xffffff : color,
    linewidth: width,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: Boolean(colors),
  });
  const line = new LineSegments2(geometry, material);
  line.frustumCulled = false;
  line.segments = positions.length / 6;
  line.reveal = (t) => {
    geometry.instanceCount = Math.floor(line.segments * t);
    line.visible = t > 0 && material.opacity > 0.002;
  };
  return line;
}

function canvasDecal(size, world, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(world, world),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.userData.redraw = () => {
    draw(canvas.getContext('2d'), size);
    tex.needsUpdate = true;
  };
  return mesh;
}

const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';

function drawPlanNotes(ctx, size) {
  const world = 200;
  const k = size / world;
  const X = (x) => (x + world / 2) * k;
  const Z = (z) => (z + world / 2) * k;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = ctx.fillStyle = '#f2b422';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.5;

  const bubble = (x, z, label) => {
    ctx.beginPath();
    ctx.arc(X(x), Z(z), 2.3 * k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `600 ${2.4 * k}px ${MONO}`;
    ctx.fillText(label, X(x), Z(z) + 0.1 * k);
  };
  columnLinesX.forEach((x, i) => {
    bubble(x, -B.outZ - 11, 'ABCDE'[i]);
    bubble(x, B.outZ + 11, 'ABCDE'[i]);
  });
  for (let i = 0; i < B.lines; i++) {
    bubble(-B.outX - 11, frameZ(i), String(i + 1));
    bubble(B.outX + 11, frameZ(i), String(i + 1));
  }

  ctx.font = `500 ${2.1 * k}px ${MONO}`;
  ctx.fillText(`${(B.halfX * 2).toFixed(1)} m`, X(0), Z(B.outZ + 17.4));
  ctx.save();
  ctx.translate(X(-B.outX - 17), Z(0));
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(`${B.bays} BAYS @ ${B.bay.toFixed(1)} m`, 0, 0);
  ctx.restore();

  ctx.font = `600 ${2.2 * k}px ${MONO}`;
  [-22, 0, 22].forEach((d, i) => ctx.fillText(`DOCK ${i + 1}`, X(B.outX + 18), Z(d - 7.6)));
  ctx.fillText('MEZZANINE', X(-B.halfX / 2), Z(4));
  ctx.fillText('WAREHOUSE', X(B.halfX / 2), Z(4));
}

function drawStamp(ctx, size) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = ctx.fillStyle = '#ff5a3c';
  ctx.lineWidth = size * 0.022;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = size * 0.008;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${size * 0.05}px ${MONO}`;
  const text = '  LIAISONING  ·  PLANS  ·  BY-LAWS  ·  CLEARED  ·  ';
  const step = (Math.PI * 2) / text.length;
  ctx.save();
  ctx.translate(c, c);
  [...text].forEach((ch, i) => {
    ctx.save();
    ctx.rotate(i * step);
    ctx.translate(0, -size * 0.355);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();

  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(-0.16);
  ctx.font = `800 ${size * 0.15}px ${MONO}`;
  ctx.fillText('APPROVED', 0, 0);
  ctx.lineWidth = size * 0.012;
  ctx.strokeRect(-size * 0.335, -size * 0.095, size * 0.67, size * 0.19);
  ctx.restore();

  // Grain so it reads as ink rather than a clean graphic
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.8})`;
    const s = Math.random() * size * 0.009;
    ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
  }
  ctx.globalCompositeOperation = 'source-over';
}

const boundaryPts = [
  [-PLOT.x, -PLOT.z],
  [PLOT.x, -PLOT.z],
  [PLOT.x, PLOT.z - 10],
  [PLOT.x - 10, PLOT.z],
  [-PLOT.x, PLOT.z],
];

function dashedLoop(points, dash = 3.2, gap = 1.3) {
  const pos = [];
  points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / (dash + gap));
    for (let k = 0; k < n; k++) {
      const a = k / n;
      const b = a + dash / len;
      pos.push(ax + (bx - ax) * a, 0.12, az + (bz - az) * a, ax + (bx - ax) * b, 0.12, az + (bz - az) * b);
    }
  });
  return new Float32Array(pos);
}

function rippleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

export function createBlueprint(tier) {
  const group = new THREE.Group();
  const lineScale = tier === 'low' ? 0.85 : 1;

  const { positions, heat } = wireSegments();
  const wire = fatLines(positions, { color: hdrGold(1.05), width: 1 * lineScale });
  const fea = fatLines(positions, { colors: heat, width: 1.5 * lineScale, opacity: 0 });
  const wireRoot = new THREE.Group();
  wireRoot.add(wire, fea);
  group.add(wireRoot);

  const plan = fatLines(planSegments(), { color: hdrGold(1), width: 1 * lineScale });
  group.add(plan);

  const notes = canvasDecal(2048, 200, drawPlanNotes);
  notes.position.y = 0.11;
  notes.material.color.setScalar(1.3);
  group.add(notes);

  const boundary = fatLines(dashedLoop(boundaryPts), { color: hdrGold(1.5), width: 2 * lineScale });
  group.add(boundary);

  const stamp = canvasDecal(768, 46, drawStamp);
  stamp.material.blending = THREE.NormalBlending;
  stamp.position.set(-14, 0.14, 26);
  group.add(stamp);

  // Survey stakes with a pulse where each one lands
  const stakePoints = [];
  boundaryPts.forEach(([ax, az], i) => {
    const [bx, bz] = boundaryPts[(i + 1) % boundaryPts.length];
    const parts = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 24));
    for (let k = 0; k < parts; k++) stakePoints.push([ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts]);
  });

  const stakeGeo = new THREE.CylinderGeometry(0.1, 0.05, 1.7, 5);
  stakeGeo.translate(0, 0.85, 0);
  const stakes = new THREE.InstancedMesh(
    stakeGeo,
    new THREE.MeshBasicMaterial({ color: hdrGold(2.2), toneMapped: false }),
    stakePoints.length,
  );
  stakes.frustumCulled = false;
  const rippleMat = new THREE.MeshBasicMaterial({
    map: rippleTexture(),
    color: hdrGold(2),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const rippleGeo = new THREE.PlaneGeometry(1, 1);
  rippleGeo.rotateX(-Math.PI / 2);
  const ripples = stakePoints.map(([x, z]) => {
    const m = new THREE.Mesh(rippleGeo, rippleMat.clone());
    m.position.set(x, 0.14, z);
    group.add(m);
    return m;
  });
  group.add(stakes);

  // Laser shots from the instrument to every stake
  const laserPos = [];
  const head = [SITE_STATION.x, 1.72 * STATION_SCALE, SITE_STATION.z];
  stakePoints.forEach(([x, z]) => laserPos.push(...head, x, 1.2, z));
  const laser = fatLines(new Float32Array(laserPos), { color: new THREE.Color(1.6, 0.25, 0.1), width: 1.2, opacity: 0.8 });
  group.add(laser);

  const dummy = new THREE.Object3D();
  let intro = 0;

  return {
    group,
    wireRoot,
    fontsReady() {
      notes.userData.redraw();
      stamp.userData.redraw();
    },
    setIntro(t) {
      intro = t;
    },
    update(p) {
      // Hero model: draws in on load, collapses into the ground, then rises again from the plan
      const flatten = smooth(seg(p, TL.flatten));
      const rise = smooth(seg(p, TL.wireRise));
      const collapsed = p > TL.wireFade[1] && p < TL.wireRise[0];
      const fadeHero = 1 - seg(p, TL.wireFade);
      const fadeRise = seg(p, [TL.wireRise[0], TL.wireRise[0] + 0.02]);
      const fadeOut = 1 - smooth(seg(p, [TL.reveal[0], TL.columns[0]]));

      const risen = p >= TL.wireRise[0];
      wireRoot.scale.y = risen ? Math.max(0.0005, rise) : Math.max(0.0005, 1 - flatten);

      wire.material.opacity = (risen ? fadeRise * fadeOut : fadeHero) * 0.92;
      wire.reveal(collapsed ? 0 : p <= 0.001 ? intro : 1);
      if (risen && fadeOut <= 0) wire.visible = false;

      const feaT = seg(p, TL.fea) * (1 - seg(p, TL.feaFade));
      fea.material.opacity = feaT * 0.95;
      fea.visible = feaT > 0.002;

      // Dimension and survey lines
      const boundaryFade = 1 - smooth(seg(p, TL.planFade));
      boundary.material.opacity = boundaryFade;
      boundary.reveal(seg(p, TL.boundary));

      const planT = seg(p, TL.plan);
      plan.material.opacity = boundaryFade * 0.85;
      plan.reveal(planT);
      notes.material.opacity = smooth(seg(p, [TL.plan[0] + 0.03, TL.plan[1]])) * boundaryFade;
      notes.visible = notes.material.opacity > 0.002;

      // Stamp slams down, then lifts away
      const stampT = seg(p, TL.stamp);
      const stampOut = 1 - seg(p, TL.stampFade);
      stamp.visible = stampT > 0 && stampOut > 0;
      stamp.material.opacity = Math.min(1, stampT * 3) * stampOut;
      const s = 1 + (1 - outCubic(stampT)) * 1.6;
      stamp.scale.set(s, s, 1);

      // Stakes, ripples and laser
      const stakesT = seg(p, TL.stakes);
      const stakesFade = 1 - seg(p, TL.reveal);
      stakes.visible = stakesT > 0 && stakesFade > 0;
      if (stakes.visible) {
        stakePoints.forEach(([x, z], i) => {
          const t = outCubic(staggered(stakesT, i, stakePoints.length, 0.3));
          dummy.position.set(x, (1 - t) * 3, z);
          dummy.scale.set(1, t * stakesFade, 1);
          dummy.updateMatrix();
          stakes.setMatrixAt(i, dummy.matrix);

          const r = ripples[i];
          const rt = staggered(stakesT, i, stakePoints.length, 0.3);
          const w = Math.max(0, rt * 1.4 - 0.1);
          r.visible = rt > 0 && rt < 1;
          r.scale.setScalar(1 + w * 16);
          r.material.opacity = (1 - rt) * 0.9;
        });
        stakes.instanceMatrix.needsUpdate = true;
      } else {
        ripples.forEach((r) => (r.visible = false));
      }

      const laserT = seg(p, TL.laser);
      const laserOut = 1 - seg(p, [TL.plan[0], TL.plan[0] + 0.02]);
      laser.material.opacity = 0.85 * laserOut;
      laser.reveal(laserT);
    },
  };
}
