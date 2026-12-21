import { defineShape } from '../core/define.ts';

/** One continuous road surface so the contact front crosses paint and asphalt together. */
export const wetLane = defineShape({
  name: 'wet-lane',
  about: 'A worn broken stripe beside a solid stripe, absorbing a succession of splash footprints.',
  params: { stripe: 0.13, reach: 0.55, soak: 0.7, passTime: 0.8, start: 0.4, reveal: 1, grain: 0, pavement: 0.23 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - 0.16 * uv.x);
  vec2 key = vec2(p_grain, PLAY * 3.0);
  float grit = hash21(floor(q * vec2(135.0, 60.0)) + key);
  float wear = vnoise(q * vec2(36.0, 17.0) + key);
  float edge = vnoise(q * vec2(11.0, 5.0) + key);
  float bed = abs(q.y) + 0.27 * pow(abs(q.x), 4.0) - 0.69 * sqrt(p_reveal) + 0.15 * (edge - 0.5);
  float cut = abs(q.x) - 0.88 * p_reveal + 0.13 * (wear - 0.5) + 0.09 * abs(q.y);
  float outline = max(bed, cut);
  float chip = (wear - 0.5) * 0.049 + (grit - 0.5) * 0.023;
  float dash = abs(fract(q.x * 2.85 + 0.5) - 0.5) - 0.345;
  float broken = fillw(max(abs(q.y - 0.2) - p_stripe, dash) + chip, 0.08);
  float solid = fillw(abs(q.y + 0.2) - p_stripe + chip, 0.08);
  vec3 aggregate = mix(c2, c0, p_pavement * (0.23 + 0.7 * wear));
  vec3 tar = aggregate * (p_pavement + 0.14 * grit + 0.06 * wear);
  vec3 dry = mix(mix(tar, c0, broken), c1, solid);
  dry *= 0.88 + 0.12 * grit;

  float wet = 0.0;
  for (int i = 0; i < 6; ++i) {
    float s = float(i) * 0.2;
    float age = T - p_start - s * p_passTime;
    float spread = 1.0 - pow(1.0 - clamp(age / 0.25, 0.0, 1.0), 3.0);
    vec2 delta = q - vec2(-0.61 + 1.22 * s, 0.07 * sin(9.0 * s + p_grain));
    float dist = length(delta * vec2(2.6, 1.0)) + 0.19 * (edge - 0.5) + 0.12 * (wear - 0.5);
    wet = max(wet, spread * fillw(dist - p_reach * spread, 0.11));
  }
  vec3 soaked = dry * (1.0 - p_soak) + c2 * 0.085;
  float gleam = smoothstep(0.67, 0.89, vnoise(q * vec2(9.0, 42.0) + key));
  soaked += c0 * (0.16 + 0.19 * grit) * gleam;
  return vec4(inked(mix(dry, soaked, wet), outline * 2.0), fillw(outline, 0.12));
}`,
});
