import { defineShape } from '../core/define.ts';

export const goldLeaf = defineShape({
  name: 'gold-leaf',
  about: 'A pointed golden leaf with a bending midrib, a shaded half, side veins and a short stem.',
  params: { curl: 0.18, roll: 1, vein: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float roll = clamp(p_roll, 0.24, 1.0);
  vec2 q = vec2(uv.x, uv.y / roll);
  float bend = p_curl * (q.x * q.x - 0.18);
  vec2 r = vec2(q.x, q.y - bend);
  float t = clamp((r.x + 0.8) / 1.62, 0.0, 1.0);
  float s = max(0.0, sin(3.14159265 * t));
  float halfW = 0.42 * sqrt(s) * (1.0 - 0.22 * t) + 0.0015;
  float body = max(abs(r.y) - halfW, max(-0.8 - r.x, r.x - 0.82));
  float stem = max(abs(r.y) - 0.02, max(-0.95 - r.x, r.x + 0.74));
  float d = min(body, stem) * roll;
  // Across the blade: the lit lower half is c0, the shaded upper edge c1, and the tip warms toward c2.
  float across = clamp(r.y / max(halfW, 0.02), -1.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.36 + 0.36 * across + 0.16 * (t - 0.5), 0.0, 1.0));
  col = mix(col, c2, 0.22 * smoothstep(0.62, 1.0, t));
  // Midrib and two slanting side veins.
  float veinW = max(0.015 * p_vein, PIXEL * 0.5);
  float inside = step(abs(r.y), halfW);
  float rib = fillw((abs(r.y) - veinW) * roll, 0.16) * inside * step(-0.78, r.x) * step(r.x, 0.74);
  float side1 = abs(r.x - (-0.3 + abs(r.y) * 0.8));
  float side2 = abs(r.x - (0.08 + abs(r.y) * 0.8));
  float side = fillw((min(side1, side2) - veinW * 0.8) * roll, 0.12) * inside * step(abs(r.y), halfW * 0.86);
  col = mix(col, c2, clamp(p_vein, 0.0, 1.0) * max(rib * 0.85, side * 0.45));
  return vec4(inked(col, d), fill(d));
}`,
});
