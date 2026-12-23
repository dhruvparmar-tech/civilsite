import * as THREE from 'three';
import { TL } from './config.js';
import { lerp, seg, smooth } from './util.js';

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

const skyFrag = /* glsl */ `
  varying vec3 vDir;
  uniform float uDay, uDusk, uTime, uSunGlow;
  uniform vec3 uSun;
  uniform sampler2D uNoise;

  vec3 ramp(float h, vec3 low, vec3 mid, vec3 high) {
    return h < 0.18 ? mix(low, mid, h / 0.18) : mix(mid, high, pow((h - 0.18) / 0.82, 0.7));
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);

    vec3 voidC = vec3(0.0032, 0.003, 0.0028) + vec3(0.0135, 0.0095, 0.0038) * exp(-h * 9.0);

    vec3 day = ramp(h, vec3(1.0, 0.68, 0.38), vec3(0.74, 0.62, 0.52), vec3(0.075, 0.2, 0.46));
    vec3 dusk = ramp(h, vec3(1.0, 0.36, 0.08), vec3(0.5, 0.16, 0.2), vec3(0.018, 0.035, 0.11));
    vec3 lit = mix(day, dusk, uDusk);

    float sun = max(dot(d, uSun), 0.0);
    vec3 sunTint = mix(vec3(1.0, 0.82, 0.55), vec3(1.0, 0.5, 0.2), uDusk);
    lit += sunTint * (pow(sun, 10.0) * 0.16 + pow(sun, 96.0) * 0.4 + pow(sun, 1600.0) * 6.0) * uSunGlow;

    // Streaky high cloud, stretched towards the horizon
    vec2 uv = d.xz / (d.y + 0.16);
    float cloud = texture2D(uNoise, uv * 0.11 + vec2(uTime * 0.0012, 0.0)).r;
    cloud = smoothstep(0.48, 0.74, cloud + texture2D(uNoise, uv * vec2(0.36, 0.9)).g * 0.16 - 0.08);
    cloud *= smoothstep(0.0, 0.1, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
    vec3 cloudC = mix(vec3(1.0, 0.9, 0.78), vec3(0.9, 0.42, 0.28), uDusk);
    lit = mix(lit, cloudC, cloud * mix(0.5, 0.7, uDusk));

    gl_FragColor = vec4(mix(voidC, lit, uDay), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const dustVert = /* glsl */ `
  attribute float aSeed;
  uniform float uTime, uSize;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.11 + aSeed * 40.0) * 3.5;
    p.y += mod(uTime * (0.25 + aSeed * 0.5) + aSeed * 40.0, 34.0) - 2.0;
    p.z += cos(uTime * 0.09 + aSeed * 60.0) * 3.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.5 + aSeed) * (160.0 / -mv.z);
    vAlpha = (1.0 - smoothstep(20.0, 32.0, p.y)) * smoothstep(0.0, 3.0, p.y);
  }
`;

const dustFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.05, 0.5, d);
    gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
  }
`;

export function createAtmosphere(scene, renderer, noise, tier) {
  const sunDir = new THREE.Vector3(0.46, 0.25, -0.85).normalize();
  const skyUniforms = {
    uDay: { value: 0 },
    uDusk: { value: 0 },
    uTime: { value: 0 },
    uSunGlow: { value: 1 },
    uSun: { value: sunDir },
    uNoise: { value: noise },
  };

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  // Image-based light comes from the daytime sky once; the sky uniforms then animate freely
  const envScene = new THREE.Scene();
  const envSky = sky.clone();
  envSky.material = sky.material.clone();
  envSky.material.uniforms = {
    ...skyUniforms,
    uDay: { value: 1 },
    uDusk: { value: 0 },
    uSun: { value: sunDir },
    uNoise: { value: noise },
    uTime: { value: 0 },
    uSunGlow: { value: 0 }, // the sun itself is the directional light; in the IBL it floods everything
  };
  envSky.scale.setScalar(50);
  envSky.material.vertexShader = /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  envScene.add(envSky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(envScene, 0.02, 0.1, 200).texture;
  pmrem.dispose();
  scene.environment = env;

  const sun = new THREE.DirectionalLight(0xfff0d6, 0);
  sun.position.copy(sunDir).multiplyScalar(230);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(tier === 'high' ? 2048 : 1024);
  const s = sun.shadow.camera;
  s.left = s.bottom = -115;
  s.right = s.top = 115;
  s.near = 40;
  s.far = 460;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6d543a, 0);
  scene.add(hemi);

  // Keeps instruments readable while the world is still a drawing
  const studio = new THREE.DirectionalLight(0xffe6b8, 0);
  studio.position.set(40, 60, 90);
  scene.add(studio);

  scene.fog = new THREE.FogExp2(0x231e14, 0.0016);
  const fogVoid = new THREE.Color(0x231e14); // same as the sky's horizon glow, so the drafting void has no hard edge
  const fogDay = new THREE.Color(0xdcae80);
  const fogDusk = new THREE.Color(0x9c4a30);

  const count = tier === 'low' ? 140 : 340;
  const dustPos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 240;
    dustPos[i * 3 + 1] = Math.random() * 2;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 240;
    seeds[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const dustUniforms = {
    uTime: { value: 0 },
    uSize: { value: 3.2 * renderer.getPixelRatio() },
    uColor: { value: new THREE.Color(1.4, 1.0, 0.45) },
    uOpacity: { value: 0.5 },
  };
  const dust = new THREE.Points(
    dustGeo,
    new THREE.ShaderMaterial({
      vertexShader: dustVert,
      fragmentShader: dustFrag,
      uniforms: dustUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);

  return {
    sun,
    update(p) {
      const day = smooth(seg(p, TL.reveal));
      const dusk = smooth(seg(p, TL.dusk));
      skyUniforms.uDay.value = day;
      skyUniforms.uDusk.value = dusk;

      sun.intensity = day * lerp(6.2, 0.9, dusk);
      sun.color.setRGB(1, lerp(0.86, 0.52, dusk), lerp(0.66, 0.3, dusk));
      hemi.intensity = day * lerp(0.75, 0.36, dusk);
      studio.intensity = (1 - day) * 3.2;
      scene.environmentIntensity = lerp(0.05, lerp(0.34, 0.1, dusk), day);

      scene.fog.color.copy(fogVoid).lerp(fogDay, day).lerp(fogDusk, dusk);
      scene.fog.density = lerp(0.0016, 0.00085, day);
      dustUniforms.uOpacity.value = lerp(0.55, 0.18, day);
    },
    tick(time, camera) {
      skyUniforms.uTime.value = time;
      dustUniforms.uTime.value = time;
      sky.position.copy(camera.position);
      sky.scale.setScalar(camera.far * 0.9);
    },
  };
}
