import { defineShape } from '../core/define.ts';

// Both passes use the same cut in the unbroken cake's coordinates. The kernels
// on either bank travel with their half instead of sliding under the crack.
export const seedDisk = defineShape({
  name: 'pressed-seed-disk',
  about: 'Compacted kernels with a bevelled edge and an advancing forked fracture.',
  params: { fracture: 0, grain: 1, gap: 0, front: 0, teeth: 1, salt: 0 },
  glsl: `float faultX(float y) {
  float t = y * 7.5 + p_salt;
  float i = floor(t);
  float zig = mix(hash21(vec2(i, p_salt)), hash21(vec2(i + 1.0, p_salt)), fract(t));
  return -0.22 * y + p_teeth * (0.21 * (zig - 0.5) + 0.04 * sin(y * 13.0));
}
float forkLine(vec2 q, float root, float side, float reach, float start) {
  float s = (q.x - faultX(root)) * side;
  float h = root - 0.51 * s + 0.07 * abs(fract(6.0 * s + 0.5) - 0.5) * 2.0;
  float tip = reach * smoothstep(start, start + 0.24, p_front);
  float branch = max(abs(q.y - h) - 0.025 * (1.0 - s / reach), max(-s, s - tip));
  return max(branch, start - p_front + 0.02);
}
vec4 shape(vec2 uv) {
  float bank = uv.x - faultX(uv.y);
  float side = bank < 0.0 ? -1.0 : 1.0;
  vec2 q = uv - vec2(side * p_gap, 0.0);
  float cut = abs(bank) - p_gap;
  float grit = vnoise(q * 31.0 + vec2(p_salt)) - 0.5;
  float r = length(q - vec2(0.0, 0.045)) + 0.021 * grit;
  float outer = min(r, length(q + vec2(0.0, 0.055)) + 0.02 * grit) - 0.745;
  float edge = p_gap > 0.001 ? max(outer, -cut) : outer;
  float run = 0.88 - 1.8 * p_front - q.y;
  float seam = max(cut * 0.78 - 0.033 - grit * 0.015, run);
  float fork = min(forkLine(q, 0.29, 1.0, 0.54, 0.33), forkLine(q, -0.12, -1.0, 0.61, 0.56));
  float crack = min(seam, fork);
  if (p_fracture > 0.5) {
    float lip = 0.022 + grit * 0.012;
    vec3 face = mix(c1 * 0.18, mix(c0, c2, 0.68), smoothstep(-0.004, 0.007, crack));
    return vec4(face, fillw(max(edge, crack - lip), 0.045));
  }
  vec2 cell = q * (6.35 / p_grain);
  cell += 0.28 * vec2(sin(5.2 * q.y + p_salt), sin(5.7 * q.x));
  cell.x += 0.5 * mod(floor(cell.y), 2.0);
  vec2 id = floor(cell) + vec2(p_salt);
  float a = hash21(id);
  float b = hash21(id + vec2(8.4, 3.1));
  vec2 g = fract(cell) - 0.5 - 0.19 * (vec2(a, b) - 0.5);
  float angle = 6.28 * hash21(id + vec2(0.0, 9.7));
  vec2 axis = vec2(cos(angle), sin(angle));
  vec2 k = vec2(dot(g, axis), dot(g, vec2(-axis.y, axis.x)));
  k.y *= 1.0 + 0.75 * k.x;
  float seed = length(k * vec2(0.5, 1.0)) - (0.18 + 0.037 * b);
  vec3 binder = mix(c1, c0, 0.34 + 0.18 * q.y + 0.21 * grit);
  vec3 kernel = mix(c2, c0, smoothstep(0.57, 0.84, a));
  kernel *= 0.81 + 0.28 * b + 0.5 * g.y;
  vec3 top = mix(binder, c1 * 0.52, fillw((seed - 0.035) * 0.12, 0.05));
  top = mix(top, kernel, fillw(seed * 0.12, 0.045));
  float bevel = smoothstep(0.685, 0.738, r);
  top = mix(top, mix(c0, c2, 0.42) * (0.95 + 0.28 * q.y), bevel);
  vec3 crust = mix(c1, c0, 0.25 + 0.24 * grit) * (0.71 + 0.18 * cos(62.0 * q.x));
  vec3 paint = mix(crust, top, fillw(r - 0.74, 0.15));
  return vec4(inked(paint, edge * 1.8), fillw(edge, 0.21));
}`,
});
