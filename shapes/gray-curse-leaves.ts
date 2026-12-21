// Shapes for debuff.gray-curse-leaves: the settled gray ash deposit on the floor beneath the cursed bush, and the
// flat leaf fan that stands in for the 3D mesh foliage on hosts without depth.
// Every shape colours strictly from c0, c1, c2, avoids discard/while and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A mottled deposit of settled gray curse ash on the floor beneath the foliage, spreading outward as `cover`
 * rises and flecked with small settled grains. c0 is the deep ash body (secondary), c1 the lighter dust patches
 * (primary), c2 the bright grains and leading rim (accent).
 */
export const ashStain = defineShape({
  name: 'gray-curse-ash',
  about: 'An irregular ashen deposit spreading outward across the floor, mottled and flecked with settled grains.',
  params: {
    /** How far the deposit has spread, 0 none .. 1 full. */
    cover: 1,
    /** Density and brightness of the settled curse grains scattered across it. */
    speck: 0.6,
    /** Strength of the internal mottled patches, 0 flat .. 1 strongly blotched. */
    patch: 0.5,
    /** Constant per-play seed (0..1) picking the outline, mottling and grain places. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float grow = clamp(p_cover, 0.0, 1.0);
  if (grow <= 0.004) return vec4(c0, 0.0);
  float r = length(uv);
  vec2 dir = r > 0.0001 ? uv / r : vec2(1.0, 0.0);
  float edgeNoise = 0.70 + 0.20 * vnoise(dir * 1.9 + vec2(p_phase * 7.0, 3.1)) + 0.08 * vnoise(uv * 3.2 + p_phase * 5.0);
  float bound = grow * (0.60 + 0.30 * edgeNoise);
  float edgeD = r - bound;
  if (edgeD > 0.26) return vec4(c0, 0.0);

  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float m = fbm(uv * 2.4 + vec2(p_phase * 5.3, 1.9));
  float patched = m + 0.16 * p_patch;
  float patchA = mix(smoothstep(0.36, 0.66, patched), step(0.5, patched), 1.0 - isSoft);

  float bodyD = edgeD * 0.5;
  float bodyCov = fillw(bodyD, 0.45);
  float depthFade = clamp(1.0 - r / max(bound, 0.06), 0.0, 1.0);
  vec3 bodyCol = mix(c0, c1, clamp(patchA * (0.22 + 0.34 * depthFade), 0.0, 1.0));

  // Settled curse grains scattered across the deposit.
  vec2 g = uv * vec2(5.6, 4.2) + vec2(p_phase * 3.7, p_phase * 5.1);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h0 = hash21(id + 1.3);
  float h1 = hash21(id + 7.7);
  float h2 = hash21(id + 13.1);
  vec2 off = (vec2(h1, h2) - 0.5) * 0.58;
  float gr = 0.055 + 0.075 * h2;
  float dGrain = length(f - off) - gr;
  float pick = step(0.74 - 0.30 * clamp(p_speck, 0.0, 1.0), h0);
  float inside = step(r, bound * 0.93) * step(0.06, grow);
  float grainCov = pick * inside * fillw(dGrain, 0.1);
  vec3 grainCol = mix(c2, mix(c2, c1, 0.55), step(0.5, h1));

  // Crisp leading rim while the deposit spreads on flat themes; a soft dusty fringe on soft themes.
  float rimBand = (1.0 - isSoft) * stroke(edgeD + 0.03, 0.024) * step(grow, 0.995) * step(0.02, grow);
  float fringe = isSoft * 0.24 * halo(max(edgeD, 0.0), 0.16) * (0.4 + 0.6 * p_patch);

  vec3 col = mix(bodyCol, c2, clamp(rimBand, 0.0, 1.0) * 0.85);
  col = mix(col, grainCol, grainCov);
  col = inked(col, bodyD * 1.2);
  float a = max(max(bodyCov, grainCov), max(fringe, rimBand));
  return vec4(col, a);
}`,
});

/**
 * A fan of pointed leaf blades rooted at the bottom centre, darkening as `dark` rises: the flat fallback drawn for
 * the 3D mesh foliage on Canvas 2D hosts. c0/c1 are the fresh leaf roles, c2 the darkened leaf role.
 */
export const leafBush = defineShape({
  name: 'gray-curse-leaf-fan',
  about: 'A fan of pointed leaf blades rooted at the bottom centre that shift from fresh to curse-darkened.',
  params: {
    /** Number of leaf blades in the fan. */
    leaves: 7,
    /** Angular half-span of the fan in radians. */
    fan: 0.7,
    /** Curse progress across the fan, 0 fresh .. 1 fully darkened. */
    dark: 0,
    /** Constant per-play seed (0..1) for blade order and length. */
    seed: 0.3,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_leaves + 0.5), 1.0, 8.0);
  vec2 q = vec2(uv.x * ASPECT, uv.y + 1.0);
  float bestD = 1.0;
  vec3 col = c0;
  for (int i = 0; i < 8; i++) {
    if (float(i) < n) {
      float fi = float(i);
      float s = n > 1.5 ? fi / (n - 1.0) * 2.0 - 1.0 : 0.0;
      float jit = hash21(vec2(fi * 3.1, p_seed * 19.0)) - 0.5;
      float ang = s * p_fan + jit * 0.2;
      float L = (1.46 + 0.26 * sin(fi * 2.1 + p_seed * 9.0)) * (1.0 - 0.16 * abs(s));
      vec2 dir = vec2(sin(ang), cos(ang));
      float along = dot(q, dir);
      float across = abs(q.x * dir.y - q.y * dir.x);
      float t = clamp(along / L, 0.0, 1.0);
      float w = 0.125 * (1.0 - 0.78 * t) + 0.018;
      float d = max(across - w, max(-along, along - L));
      if (d < bestD) {
        bestD = d;
        float fresh = clamp(0.3 + 0.3 * sin(fi * 1.7 + p_seed * 5.0), 0.0, 1.0);
        vec3 freshCol = mix(c0, c1, fresh);
        vec3 darkCol = mix(c2, c1 * 0.38, 0.2 + 0.15 * fresh);
        float dk = smoothstep(0.06, 0.94, clamp(p_dark + 0.12 * (0.5 - abs(s)), 0.0, 1.0));
        col = mix(freshCol, darkCol, dk);
      }
    }
  }
  float cov = fillw(bestD, 0.22);
  vec3 inkedCol = inked(col, bestD);
  return vec4(inkedCol, cov);
}`,
});
