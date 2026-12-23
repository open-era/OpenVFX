import { defineShape } from '../core/define.ts';

/**
 * An underwater seabed mound with smooth river pebbles and gently shifting caustic light veins.
 * c0 is deep substrate, c1 is lit moss/pebble tops, c2 is shimmering caustic accent.
 */
export const seabedMound = defineShape({
  name: 'seabed-mound',
  about: 'Underwater pebble and sand holdfast mound with gently swaying caustic light veins.',
  params: { phase: 0, swell: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float wave = 0.045 * sin(uv.x * 5.2 + PLAY * 6.2831853);
  vec2 m = vec2(uv.x * 0.96, (uv.y + 0.14) * 1.24);
  float dMound = length(m) - (0.84 + wave);
  dMound = max(dMound, -uv.y - 0.64);

  vec2 p1 = vec2((uv.x + 0.44) * 0.95, (uv.y + 0.16) * 1.65);
  float dP1 = length(p1) - 0.28;
  vec2 p2 = vec2((uv.x - 0.42) * 0.98, (uv.y + 0.2) * 1.72);
  float dP2 = length(p2) - 0.25;
  vec2 p3 = vec2((uv.x - 0.02) * 0.9, (uv.y + 0.28) * 1.85);
  float dP3 = length(p3) - 0.26;
  float dPeb = min(dP1, min(dP2, dP3));
  float dAll = min(dMound, dPeb);

  float topShade = smoothstep(-0.52, 0.42, uv.y);
  vec3 baseCol = mix(c0, c1, mix(topShade * 0.72, step(0.42, topShade) * 0.75, flatMode));

  float ph = p_phase * 6.2831853;
  float cWave = 0.5 + 0.5 * sin(uv.x * 6.8 + ph + 0.8 * p_swell * sin(uv.y * 4.5 - ph));
  float cMask = smoothstep(0.62, 0.92, cWave) * smoothstep(-0.28, 0.36, uv.y);
  float cBand = mix(cMask * 0.68, step(0.45, cMask) * 0.85, flatMode);
  vec3 moundCol = mix(baseCol, c2, cBand);

  float pebHit = fillw(dPeb, 0.26);
  float pebLit = smoothstep(-0.24, 0.12, -dPeb) * smoothstep(-0.36, 0.05, uv.y);
  vec3 pebCol = mix(c0, c1, mix(0.35 + 0.5 * pebLit, 0.35 + 0.55 * step(0.35, pebLit), flatMode));
  pebCol = mix(pebCol, c2, mix(0.22 * smoothstep(0.45, 0.9, pebLit), 0.35 * step(0.62, pebLit), flatMode));

  vec3 col = mix(moundCol, pebCol, pebHit);
  float a = fill(dAll);
  a = max(a, EDGE * 0.26 * halo(max(dAll, 0.0), 0.18));
  return vec4(inked(col, dAll), a);
}`,
});

/**
 * A glossy oxygen pearl beading on an aquatic plant leaf before releasing into the water column.
 * c0 is bright bubble rim/tint, c1 is deeper inner body, c2 is bright specular highlight.
 */
export const oxygenPearl = defineShape({
  name: 'oxygen-pearl',
  about: 'Glossy oxygen bubble pearl with rim shading and upper-left specular glint.',
  params: { radius: 0.56 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float r = length(uv);
  float rad = max(p_radius, 0.001);
  float d = r - rad;

  float rim = smoothstep(rad * 0.42, rad * 0.96, r);
  float dSpec = length(uv - vec2(-0.28, 0.28) * rad) - rad * 0.25;
  float spec = fillw(dSpec, 0.26);

  float dCaust = length(uv - vec2(0.24, -0.24) * rad) - rad * 0.22;
  float caust = fillw(dCaust, 0.28);

  vec3 softCol = mix(c1, c0, 0.38 + 0.62 * rim);
  softCol = mix(softCol, c0, 0.4 * caust);
  softCol = mix(softCol, c2, 0.92 * spec);

  vec3 flatCol = mix(c0, c1, step(0.15, uv.x - uv.y));
  flatCol = mix(flatCol, c2, spec);

  vec3 col = mix(softCol, flatCol, flatMode);
  float bodyA = fill(d);
  float softA = bodyA * mix(0.45, 0.96, max(rim, spec));
  float a = mix(softA, bodyA, flatMode);
  float edgeGuard = (1.0 - smoothstep(0.74, 0.96, r));
  a = max(a, EDGE * 0.35 * halo(max(d, 0.0), 0.16) * edgeGuard);
  return vec4(inked(col, d), a);
}`,
});
