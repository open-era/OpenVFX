import { defineShape } from '../core/index.ts';

// A pool of dye spreading on water: a small bright core with spiral arms winding outward to a soft wavy rim.
// `turn` drives the whole pool from its first colour (c0) through the swirl to its second (c1),
// while the arms pick up the accent (c2).
export const dyePool = defineShape({
  name: 'dye-pool',
  about: 'A pool of dye on water with spiral arms curling out from a core, shifting from its first colour to its second.',
  params: { radius: 0.86, bulge: 0.11, arms: 1, twist: 1.3, width: 0.34, rim: 0.3, turn: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float rho = r / max(p_radius, 0.05);
  float f = p_arms * (a + p_phase) - p_twist * 6.2831853 * rho;
  float fa = 0.5 * f;
  float armD = abs(sin(fa));
  float armWave = cos(fa) * cos(fa);
  float edge = p_radius * (1.0 + p_bulge * (0.55 * sin(3.0 * a + 1.3 * p_phase) + 0.30 * cos(5.0 * a - 0.8 * p_phase) + 0.15 * sin(8.0 * a + p_phase)));
  float armW = p_width * (0.35 + 0.75 * rho) * (1.0 + 1.2 * p_bulge * sin(2.0 * a + 1.1 * p_phase));
  float armCov = fillw(max(armD - armW, r - edge), 0.2);
  float coreR = max(0.05, p_radius * 0.26);
  float coreCov = fillw(r - coreR * (1.0 + 0.14 * sin(3.0 * a + p_phase)), 0.3);
  float spread = 1.0 - abs(2.0 * p_turn - 1.0);
  float t = clamp(p_turn + spread * (0.30 * (armWave - 0.5) + 0.20 * (rho - 0.5)), 0.0, 1.0);
  vec3 paint = mix(c0, c1, t);
  paint = mix(paint, c2, clamp(0.58 * armWave * (0.30 + 0.70 * rho) * (0.5 + 0.5 * p_turn) + p_rim * smoothstep(0.55, 0.98, rho), 0.0, 1.0));
  paint = mix(paint, c0, 0.35 * (1.0 - smoothstep(0.0, 0.22, rho)) * (1.0 - 0.6 * p_turn));
  float cov = max(armCov, coreCov);
  float d = min(max(armD - armW, r - edge), r - coreR);
  return vec4(inked(paint, d), cov);
}`,
});
