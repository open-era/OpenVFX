import { defineShape } from '../core/define.ts';

export const squadMember = defineShape({
  name: 'squad-member',
  about: 'A little walker with a round head, a tunic and a pair of swinging arms and legs.',
  params: { stepSize: 0, lock: 0 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float head = length(uv - vec2(0.0, 0.59)) - 0.246;
  float shirt = limb(uv, vec2(0.0, 0.125), vec2(0.0, -0.205)) - 0.178;
  float side = sign(uv.x);
  vec2 p = vec2(abs(uv.x), uv.y);
  float arm = limb(p, vec2(0.12, 0.165), vec2(0.36 + side * p_stepSize * 0.11, -0.18 + 0.13 * side * p_stepSize)) - 0.105;
  float foot = limb(p, vec2(0.085, -0.23), vec2(0.19 - side * p_stepSize * 0.075, -0.72 + max(0.0, side * p_stepSize) * 0.2)) - 0.12;
  float d = min(min(head, shirt), min(arm, foot));
  vec3 cloth = mix(c0, c1, (1.0 - smoothstep(-0.35, -0.23, uv.y)) * 0.34);
  vec3 col = mix(cloth, c2, 1.0 - smoothstep(0.01, 0.04, head));
  col = mix(col, c2, p_lock * 0.95);
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

export const squadBoard = defineShape({
  name: 'squad-board',
  about: 'Square sockets or their connecting rails, keyed to the same diagonal wave as the walkers.',
  params: { side: 3, rows: 3, wave: 0, delay: 0.2, rail: 0, weight: 0.04, pad: 0.4, join: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 dims = vec2(p_side, p_rows);
  vec2 board = (uv * 1.12 + 1.0) * (0.5 * dims);
  vec2 cell = clamp(floor(board), vec2(0.0), dims - 1.0);
  vec2 q = abs(board - cell - 0.5);
  float phase = (cell.x + p_rows - 1.0 - cell.y) / (p_side + p_rows - 2.0);
  float age = p_wave - phase * p_delay;
  float k = 2.0 / (1.12 * p_side);
  if (p_rail > 0.5) {
    vec2 edge = abs(q - 0.5);
    float track = max(min(edge.x, edge.y) - p_weight * 0.5, max(q.x, q.y) - 0.5 - p_weight * 0.5);
    float joint = length(edge) - p_weight * 1.45;
    float d = min(joint, max(track, 0.5 - min(q.x, q.y) - 0.52 * p_join));
    return vec4(mix(c0, c1, fillw(joint * k, 0.08)), fillw(d * k, 0.05));
  }
  float grow = smoothstep(-0.13, 0.055, age);
  vec2 v = q - p_pad * grow + 0.07;
  float d = length(max(v, 0.0)) + min(max(v.x, v.y), 0.0) - 0.07;
  float bevel = smoothstep(-0.055, -0.03, d);
  float ripple = 1.0 - smoothstep(0.0, 0.18, abs(age - 0.045));
  vec3 col = mix(c0, c1, 0.15 + 0.26 * (board.y - cell.y) + 0.32 * ripple);
  col = mix(col, c2, bevel * (0.5 + 0.5 * ripple));
  return vec4(col, fillw(d * k, 0.15) * step(0.01, grow));
}`,
});
