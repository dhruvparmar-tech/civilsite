import * as THREE from 'three';
import { TL } from './config.js';
import { lerp, seg, smooth } from './util.js';

// Single ground surface that starts as a dark drafting grid. A wavering ring of light
// spreads out from the site and turns the drawing into pale Kutch earth behind it.
export function createGround(noise) {
  const uniforms = {
    uReveal: { value: 0 },
    uGrid: { value: 1 },
    uWorked: { value: 0 },
    uNoise: { value: noise },
  };

  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(position, 1.0)).xyz;',
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vWPos;
        uniform float uReveal, uGrid, uWorked;
        uniform sampler2D uNoise;
        float gridLine(vec2 p, float cell) {
          vec2 q = p / cell;
          vec2 w = fwidth(q);
          vec2 g = abs(fract(q - 0.5) - 0.5) / w;
          // Each axis fades on its own before it aliases into moire near the horizon
          vec2 l = (1.0 - min(g, vec2(1.0))) * (1.0 - smoothstep(vec2(0.05), vec2(0.3), w));
          return max(l.x, l.y);
        }
        float groundMask;
        float groundDist;
        float groundWob;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec2 gp = vWPos.xz;
        groundDist = length(gp);
        vec4 nA = texture2D(uNoise, gp * 0.0023);
        vec4 nB = texture2D(uNoise, gp * 0.017);
        vec4 nC = texture2D(uNoise, gp * 0.083);
        groundWob = nA.r * 46.0 + nB.g * 12.0;
        groundMask = 1.0 - smoothstep(uReveal - 5.0, uReveal + 5.0, groundDist + groundWob);
        vec3 earth = mix(vec3(0.27, 0.19, 0.115), vec3(0.46, 0.34, 0.22), smoothstep(0.3, 0.7, nA.r));
        earth = mix(earth, vec3(0.2, 0.135, 0.08), smoothstep(0.42, 0.72, nB.r) * 0.6);
        earth *= 0.78 + 0.46 * nC.b;
        // Churned, darker soil inside the plot while the site is being worked
        float plot = 1.0 - smoothstep(50.0, 62.0, max(abs(gp.x), abs(gp.y) * 0.86) + nB.g * 14.0);
        earth = mix(earth, earth * vec3(0.62, 0.56, 0.5), plot * uWorked);
        diffuseColor.rgb = mix(vec3(0.012), earth, groundMask);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float fine = gridLine(gp, 2.0);
        float coarse = gridLine(gp, 10.0);
        float fade = exp(-groundDist * 0.0052);
        vec3 gold = vec3(0.95, 0.6, 0.08);
        totalEmissiveRadiance += gold * (coarse * 0.32 + fine * 0.07) * fade * (1.0 - groundMask) * uGrid;
        float ring = (1.0 - smoothstep(0.0, 11.0, abs(groundDist + groundWob - uReveal))) * step(0.5, uReveal);
        totalEmissiveRadiance += gold * ring * 1.5;`,
      );
  };

  const geometry = new THREE.CircleGeometry(2200, 96);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;

  return {
    mesh,
    update(p) {
      const t = smooth(seg(p, TL.reveal));
      uniforms.uReveal.value = t <= 0 ? 0 : lerp(0, 2600, t * t);
      uniforms.uGrid.value = 1 - seg(p, [TL.reveal[1] - 0.02, TL.reveal[1]]);
      uniforms.uWorked.value = seg(p, TL.pads);
    },
  };
}
