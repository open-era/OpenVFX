import { defineShape } from '../core/define.ts';

// A shallow pool of whey lying on the floor: a wavy pale puddle, deeper at the rim, with two slow arcs of
// reflected light and broken glints along the lip. Drawn in ground space so it lies flat on the floor.
export const wheyPool = defineShape({
  name: 'whey-pool',
  about: 'A glossy pool on the floor with slow arcs of reflected light and broken glints along its lip.',
  params: { radius: 0.88, wobble: 0.05, swirl: 0.35, rim: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = fbm(uv * 2.1 + vec2(SEED * 7.1, -p_swirl * 1.2));
  float m = fbm(uv * 4.6 + vec2(p_swirl * 1.6, SEED * 4.3));
  float edge = p_radius * (1.0 + p_wobble * (n - 0.5) * 2.0);
  float d = r - edge;
  float t = clamp(r / max(edge, 0.01), 0.0, 1.0);
  // Lighter whey in the middle, deeper toward the rim.
  vec3 rgb = mix(c0, c1, smoothstep(0.08, 0.95, t) * 0.78);
  // Two broad arcs of reflected light that turn slowly, broken up by noise so they never read as a wheel.
  float sweep = a - p_swirl * 0.9 + 0.9 * (m - 0.5);
  float arc1 = (1.0 - smoothstep(0.0, 0.15, abs(t - 0.5 - 0.08 * sin(sweep * 2.0))));
  float arc2 = (1.0 - smoothstep(0.0, 0.1, abs(t - 0.74 + 0.05 * cos(sweep * 3.0))));
  float lit = max(arc1, arc2 * 0.8) * smoothstep(0.3, 0.72, n);
  rgb = mix(rgb, c2, lit * 0.66);
  // Broken glints on the lip, not a full ring, so the pool does not look like a dish.
  float lipGlint = (1.0 - smoothstep(0.0, 0.09, abs(t - 0.9)))
    * smoothstep(0.4, 0.88, sin(a * 2.0 + 1.3 + p_swirl * 2.4) * 0.5 + 0.5 + 0.4 * (m - 0.5));
  rgb = mix(rgb, c2, lipGlint * 0.85);
  float lip = (1.0 - smoothstep(0.0, 0.07, 1.0 - t));
  rgb = mix(rgb, c1, lip * 0.5);
  return vec4(inked(rgb, d), fillw(d, 0.24));
}`,
});
