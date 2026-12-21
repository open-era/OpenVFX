import { defineShape } from '../core/define.ts';

/** Three lumpy sand heaps spilled on the floor at the foot of the rock, lit from the upper left. */
export const cavityDrift = defineShape({
  name: 'cavity-drift',
  about: 'Three shaded sand heaps on the floor with grain speckle and slide ridges, laid in ground space.',
  params: { grit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * ASPECT, uv.y);
  float detail = 1.0 - 0.8 * smoothstep(0.012, 0.05, PIXEL);
  vec2 key = vec2(PLAY * 31.7, PLAY * 11.3 + 4.2);
  vec2 wob = (vec2(vnoise(w * 2.7 + key), vnoise(w * 2.7 - key + 5.0)) - 0.5) * 0.22;
  vec2 q = w + wob;
  // The heaps are kept inside the quad with a margin so a shrinking release never cuts them off.
  vec2 m0 = vec2(-0.793, 0.108);
  vec2 m1 = vec2(-0.034, -0.188);
  vec2 m2 = vec2(0.828, 0.148);
  vec2 r0 = vec2(0.76, 0.511);
  vec2 r1 = vec2(0.90, 0.593);
  vec2 r2 = vec2(0.76, 0.511);
  float e0 = length((q - m0) / r0);
  float e1 = length((q - m1) / r1);
  float e2 = length((q - m2) / r2);
  float e = min(min(e0, e1), e2);
  float d = (e - 1.0) * 0.42;
  d += 0.06 * (vnoise(q * 6.5 + key) - 0.5) + 0.024 * (vnoise(q * 17.0 - key) - 0.5);
  vec2 off = e0 <= e1 && e0 <= e2 ? (q - m0) / r0 : e1 <= e2 ? (q - m1) / r1 : (q - m2) / r2;
  vec2 dir = normalize(off + vec2(0.0001));
  float side = dot(dir, normalize(vec2(-0.66, -0.75)));
  float h = clamp(1.0 - e, 0.0, 1.0);
  float crest = smoothstep(0.30, 0.86, h + 0.22 * side);
  vec3 sand = mix(c1, c0, clamp(0.22 + 0.42 * h + 0.46 * side, 0.0, 1.0));
  sand = mix(sand, c2, crest * 0.58);
  float ridge = 0.5 + 0.5 * sin(dot(q, vec2(9.0, 5.0)) + 3.2 * vnoise(q * 4.2 + key));
  sand *= 0.88 + 0.18 * ridge * (1.0 - crest);
  float spk = smoothstep(0.60, 0.86, vnoise(w * 46.0 + key));
  float dark = smoothstep(0.66, 0.90, vnoise(w * 53.0 - key + 3.3));
  sand = mix(sand, c2, spk * 0.42 * detail * p_grit);
  sand = mix(sand, c1 * 0.72, dark * 0.30 * detail * p_grit);
  return vec4(inked(sand, d), fill(d));
}`,
});
