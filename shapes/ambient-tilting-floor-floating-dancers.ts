import { defineShape } from '../core/define.ts';

/** Invert the projected bank before looking up the parquet and the pools beneath the two soloists. */
export const danceDeck = defineShape({
  name: 'floating-duet-deck',
  about: 'Banked circular parquet with a bevel, alternating inlaid tiles and two footlights.',
  params: { bank: 0, tiles: 5, spacing: 0.38, beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - p_bank * uv.x) / 0.54);
  float r = length(q);
  float edge = r - 0.91;
  float lip = length(q + vec2(0.0, 0.14)) - 0.91;
  float d = min(edge, lip);
  vec2 tile = vec2(q.x + q.y, q.y - q.x) * p_tiles * 0.7071;
  float check = mod(floor(tile.x) + floor(tile.y), 2.0);
  vec2 seam = abs(fract(tile) - 0.5);
  float grout = smoothstep(0.43, 0.5, max(seam.x, seam.y));
  vec3 parquet = mix(c0, c1, (0.14 + 0.65 * check) * (1.0 - 0.7 * grout));
  vec2 spot = vec2(abs(q.x) - p_spacing, q.y);
  float pool = length(spot * vec2(1.0, 0.76));
  parquet = mix(parquet, c2, 0.82 * stroke(pool - 0.145 - 0.024 * p_beat, 0.032));
  parquet = mix(parquet, c0 * 0.45, 0.84 * fillw(pool - 0.108, 0.12));
  vec3 trim = mix(c1, c2, 0.5 + 0.5 * q.x);
  vec3 face = mix(parquet, trim, smoothstep(0.84, 0.865, r));
  vec3 side = mix(c0 * 0.53, c1, 0.33 * (0.5 + 0.5 * cos(q.x * 42.0)));
  vec3 col = mix(side, face, fillw(edge, 0.12));
  return vec4(inked(col, 1.7 * d), fillw(d, 0.27));
}`,
});

/** Each limb is two tapered segments joined at the elbow or knee. Positive x faces the partner. */
export const airSoloist = defineShape({
  name: 'floating-duet-soloist',
  about: 'Dancer with a high bun, extended arms, a pleated skirt, a pointed toe and an unfolding back leg.',
  params: { side: 1, step: 0, reach: 0, flare: 0.34 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b, float startR, float endR) {
  vec2 v = b-a;
  float t = clamp(dot(p-a,v) / dot(v,v), 0.0, 1.0);
  return length(p-a-t*v) - max(mix(startR,endR,t) * 1.19, 0.54 * PIXEL);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_side, uv.y);
  float bend = p_step;
  float reach = p_reach;
  vec2 hip = vec2(-0.025, -0.035);
  vec2 shoulder = vec2(0.05, 0.335);
  vec2 head = vec2(0.078, 0.535);
  vec2 knee = vec2(0.105 + 0.075 * bend, -0.415);
  vec2 ankle = vec2(0.006 + 0.155 * bend, -0.79 + 0.04 * bend);
  float leg = limb(p, hip, knee, 0.084, 0.05);
  leg = min(leg, limb(p, knee, ankle, 0.057, 0.028));
  leg = min(leg, limb(p, ankle, ankle + vec2(0.095,-0.085), 0.034, 0.018));
  vec2 back = vec2(-0.32 - 0.055 * bend, -0.285 + 0.12 * bend);
  vec2 toe = vec2(-0.685 - 0.08 * bend, -0.18 + 0.285 * bend);
  float kick = limb(p, hip, back, 0.085, 0.055);
  kick = min(kick, limb(p, back, toe, 0.062, 0.026));
  kick = min(kick, limb(p, toe, toe + vec2(-0.128,0.045), 0.033, 0.016));
  vec2 elbow = vec2(0.325, 0.29 + 0.16 * reach);
  vec2 palm = vec2(0.625 - 0.055 * reach, 0.36 + 0.24 * reach);
  float arms = limb(p, shoulder, elbow, 0.059, 0.038);
  arms = min(arms, limb(p, elbow, palm, 0.042, 0.024));
  arms = min(arms, limb(p, palm, palm + vec2(0.085,0.045), 0.032, 0.015));
  vec2 arch = vec2(-0.24 - 0.075 * reach, 0.51 - 0.13 * reach);
  vec2 wrist = vec2(-0.21 - 0.25 * reach, 0.755 - 0.126 * reach);
  arms = min(arms, limb(p, shoulder, arch, 0.059, 0.039));
  arms = min(arms, limb(p, arch, wrist, 0.043, 0.025));
  arms = min(arms, limb(p, wrist, wrist + vec2(0.04,0.081), 0.035, 0.015));
  float neck = limb(p, shoulder, head, 0.052, 0.045);
  float face = length((p - head) * vec2(1.08,0.91)) - 0.119;
  float bun = length(p - head - vec2(-0.088,0.09)) - 0.065;
  float body = limb(p, hip, vec2(0.013,0.145), 0.115, 0.073);
  body = min(body, limb(p, vec2(0.013,0.145), shoulder, 0.073, 0.113));
  vec2 skirt = p - hip;
  skirt.y += skirt.x * (0.16 + 0.24 * bend);
  float folds = cos(24.0 * skirt.x + 1.3 * bend);
  float hem = -0.193 + 0.64 * skirt.x * skirt.x + 0.016 * folds;
  float dress = max(max(hem - skirt.y, skirt.y - 0.081), abs(skirt.x) - 0.085 - p_flare * (0.081 - skirt.y) * 3.8);
  float cloth = min(body, dress);
  float skin = min(min(leg,kick), min(arms,min(neck,min(face,bun))));
  float d = min(skin,cloth);
  vec3 silk = mix(c0,c1,0.29 + 0.14 * folds + 0.2 * bend);
  silk = mix(silk, c2, max(stroke(skirt.y - hem - 0.023, 0.031), stroke(skirt.y - 0.062, 0.029)));
  vec3 col = mix(mix(c0,c2,0.48),silk,fillw(cloth,0.12));
  col = mix(col,c1,fillw(min(bun, max(face, head.y + 0.041 - p.y)),0.10));
  return vec4(inked(col, d * 3.7), fillw(d,0.12));
}`,
});
