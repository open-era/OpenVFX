import { defineShape } from '../core/define.ts';

// Sample the resting lattice through the inverse of a squeeze. The radial
// derivative stays positive, so neighbouring slabs never cross at the heel.
export const pulledPavers = defineShape({
  name: 'pulled-pavers',
  about: 'Chamfered floor tiles drawn towards a footfall, with a separate pass for the inward inlay.',
  params: { x: 0, y: 0, pull: 0, rows: 3, gap: 0.1, cut: 0.16, open: 1, front: 0, inlay: 0, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 foot = vec2(p_x, p_y);
  vec2 rel = uv - foot;
  vec2 rest = uv + rel * p_pull / (1.0 + 1.4 * dot(rel, rel));
  float pitch = 0.94 / (p_rows + 0.5);
  vec2 id = floor(rest / pitch + 0.5);
  vec2 cell = rest / pitch - id;
  vec2 aim = id * pitch - foot;
  float r = length(aim);
  float ring = length(id) / (p_rows + 0.5);
  float salt = hash21(id + vec2(p_salt, 4.7));
  float edge = step(ring, 1.0);
  float show = clamp(p_open * 1.6 - 0.55 * ring, 0.0, 1.0);
  float halfSide = (0.5 - 0.5 * p_gap) * show * edge;
  vec2 a = abs(cell);
  float d = max(max(a.x, a.y) - halfSide, (a.x + a.y - halfSide * (2.0 - p_cut)) * 0.7071);
  float surge = 1.0 - smoothstep(0.03, 0.28, abs(r - p_front));
  float live = step(0.015, halfSide);
  if (p_inlay > 0.5) {
    vec2 axis = aim / max(0.001, r);
    vec2 q = vec2(dot(cell, axis), dot(cell, vec2(-axis.y, axis.x))) / max(halfSide, 0.01);
    float v = max(abs(q.x + 0.32 - 0.77 * abs(q.y)) - 0.145, abs(q.y) - 0.57);
    float mark = fillw(v * halfSide * pitch, 0.018) * live * step(0.23, r);
    return vec4(mix(c0, c1, surge), mark);
  }
  float bevel = smoothstep(-0.105, -0.07, d);
  float facing = smoothstep(-0.1, 0.1, cell.y - cell.x);
  float pressure = clamp(0.14 + 0.18 * salt + 0.52 * surge + 0.2 * (1.0 - ring), 0.0, 1.0);
  vec3 face = mix(c1, c0, pressure);
  vec3 lip = mix(c1 * 0.56, mix(c0, c2, 0.68 + 0.32 * surge), facing);
  vec3 slab = mix(face, lip, bevel);
  return vec4(inked(slab, d * 0.72), fillw(d * pitch, pitch * 0.28) * live);
}`,
});

export const runningTread = defineShape({
  name: 'running-tread',
  about: 'Split heel and notched forefoot with transverse grooves, pointing along the run.',
  params: { side: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * p_side);
  vec2 toe = (p - vec2(0.34, 0.025)) / vec2(0.57, 0.43);
  vec2 heel = (p - vec2(-0.535, -0.025)) / vec2(0.33, 0.33);
  float ball = max((length(toe) - 1.0) * 0.43, -0.15 - p.x + 0.15 * p.y);
  float d = min(ball, (length(heel) - 1.0) * 0.3);
  float grooves = abs(fract((p.x - abs(p.y) * 0.4) * 3.6) - 0.5) - 0.11;
  vec3 sole = mix(c0, c1, smoothstep(0.01, 0.09, grooves));
  return vec4(inked(mix(sole, c2, smoothstep(-0.12, -0.07, d)), d), fillw(d, 0.3));
}`,
});
