import { defineShape } from '../core/define.ts';

/**
 * Tight bounding box of one forged hook in the effect's local units: the eye ring sits at (0, 0), the shank drops
 * to the bend, and the horn sweeps right and up. Both the solid mesh and its flat silhouette use the same numbers.
 */
export const HOOK_BOX = { cx: 0.145, cy: -0.355, hw: 0.34, hh: 0.56 } as const;

/**
 * Flat silhouette of the forged hook, drawn where a 2D host or a camera-facing solid stands in for the 3D mesh.
 * It matches the solid's eye ring, tapered shank and horn, shaded with the theme's three metal roles.
 */
export const hookSway = defineShape({
  name: 'hook-sway',
  about: 'A single forged steel hook: eye ring, tapered shank and swept horn, shaded from three theme roles.',
  params: { sheen: 0.6 },
  glsl: `
vec4 shape(vec2 uv) {
  // Same tight box as HOOK_BOX in the effect: hw 0.34, hh 0.56, centre 0.145, -0.355.
  vec2 q = uv * vec2(0.34, 0.56) + vec2(0.145, -0.355);
  float eye = abs(length(q) - 0.078) - 0.030;
  vec2 a = vec2(0.0, -0.100);
  vec2 b = vec2(0.0, -0.600);
  vec2 ab = b - a;
  float st = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0);
  float shank = length(q - a - st * ab) - mix(0.044, 0.052, st);
  vec2 c = vec2(0.185, -0.600);
  float sweep = 4.7752;
  float ang = mod(atan(q.y - c.y, q.x - c.x) - 3.14159265, 6.2831853);
  float pc = clamp(ang, 0.0, sweep);
  vec2 bp = c + 0.185 * vec2(cos(3.14159265 + pc), sin(3.14159265 + pc));
  float rho = mix(0.052, 0.024, pow(pc / sweep, 1.45));
  float bend = length(q - bp) - rho;
  float d = min(min(eye, shank), bend);
  float facet = 0.5 + 0.5 * sin(q.y * 44.0 + q.x * 27.0);
  vec3 steel = mix(c1, c0, 0.28 + 0.72 * facet);
  float ridge = smoothstep(-0.052, -0.008, d);
  steel = mix(steel, c2, ridge * 0.9 * p_sheen);
  steel *= mix(0.70, 1.0, smoothstep(-0.045, 0.0, -d));
  return vec4(inked(steel, d * 1.8), fillw(d, 0.09));
}`,
});

/**
 * The hanging net's cast shadow on the ground: four upright strands, three cross strands and a sagging bottom
 * hem, sheared and slid sideways by the net's sway. Drawn in a floor shape's own square; rope thickness is in
 * world units so it stays right as the shadow grows.
 */
export const netCast = defineShape({
  name: 'net-cast',
  about: 'A rope net shadow on the floor: diamond-free grid of sagging ropes and knots, swaying with its net.',
  params: { sway: 0, sag: 0.28, rope: 0.04, soft: 0.35, skew: 0.16, fit: 0.86 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float t = clamp((q.y + 0.46) / 1.30, 0.0, 1.0);
  float sway = p_sway * pow(1.0 - t, 1.35) + p_skew * (t - 0.5);
  float xn = (q.x - sway) / max(p_fit, 0.05);
  float xnc = clamp(xn, -1.0, 1.0);
  // Four upright strands at xn = -1, -1/3, 1/3, 1.
  float vi = clamp(floor((xnc + 1.0) * 1.5 + 0.5), 0.0, 3.0);
  float vl = -1.0 + vi * 0.6666667;
  float dv = abs(q.x - (vl * p_fit + sway)) * SIZE.x;
  // Five rows from the sagging bottom hem (v = 0) up to the top rope (v = 1).
  float dh = 100.0;
  for (int j = 0; j < 5; j++) {
    float v = float(j) * 0.25;
    float ry = -0.46 + v * 1.30 - p_sag * (1.0 - v) * (1.0 - xnc * xnc);
    dh = min(dh, abs(q.y - ry) * SIZE.y);
  }
  float d = min(min(dv, dh) - p_rope, length(vec2(dv, dh)) - p_rope * 1.85);
  float hem = -0.46 - p_sag * (1.0 - xnc * xnc);
  float bx = abs(q.x - sway) - p_fit;
  float by = max(hem - q.y, q.y - 0.84);
  float tol = (p_rope * 1.9) / SIZE.x + p_soft * 0.10;
  float mask = fillw(max(bx, by) - tol, 0.06);
  float edge = min(min(q.x + 1.0, 1.0 - q.x), min(q.y + 1.0, 1.0 - q.y));
  mask *= smoothstep(0.0, 0.08, edge);
  float k = smoothstep(0.15, 0.4, EDGE);
  float hard = fillw(d / SIZE.x, 0.12);
  float sft = 1.0 - smoothstep(-p_soft * 0.18, p_soft * 0.18, d / SIZE.x);
  float cover = mix(hard, sft, k) * mask;
  float inside = smoothstep(-p_rope, 0.0, d);
  vec3 shade = mix(c0, c1, 0.26 + 0.24 * inside) * (0.66 - 0.16 * inside);
  return vec4(shade, cover);
}`,
});
