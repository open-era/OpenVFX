import { defineShape } from '../core/define.ts';

/** Stretched bars of stage light spilled across the floor below a wall, sliding toward the viewer. */
export const floorBands = defineShape({
  name: 'floor-bands',
  about: 'Slanted bars of stage light spilled across the floor, sliding slowly toward the viewer.',
  thin: '',
  params: { count: 4, thickness: 0.5, slant: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float t = uv.y + p_slant * uv.x + 0.85 * U;
  float f = abs(fract(t * p_count * 0.5 + 1.5) - 0.5) * 2.0;
  float dBar = (f - p_thickness) / max(p_count, 1.0);
  // Keep the spill inside an elongated pool across the floor in front of the wall.
  float r = length(uv * vec2(0.98, 1.04));
  float rim = (r - 0.9) * 0.55;
  float d = max(dBar, rim);
  float across = clamp(f / max(p_thickness, 0.05), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.42, across));
  col = mix(col, c1, smoothstep(0.55, 1.0, across));
  if (EDGE < 0.2) {
    float body = fillw(d, 0.3);
    return vec4(inked(col, d), body);
  }
  float pool = 1.0 - smoothstep(0.58, 0.88, r);
  float bar = 1.0 - smoothstep(p_thickness * 0.58, min(1.0, p_thickness * 1.12), f);
  float a = bar * pool;
  a = a * a * (3.0 - 2.0 * a);
  float glow = halo(max(dBar, 0.0), 0.16) * 0.5 * pool;
  return vec4(col, clamp(max(a, glow), 0.0, 1.0));
}`,
});
