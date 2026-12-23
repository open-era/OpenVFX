// Wooden boards, a spectral can outline and its footprint ring for ambient.ghostly-can-outlines.
import { defineShape } from '../core/define.ts';

/** Rows of weathered wooden boards with seams, butt joints, grain lines, knots and nail heads in three colours. */
export const ghostlyPlanks = defineShape({
  name: 'ghostly-can-planks',
  about: 'Wooden boards laid in rows with dark seams, staggered butt joints, grain lines, knots and nail heads.',
  params: { planks: 4, grain: 0.8, seed: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float rows = max(2.0, floor(p_planks + 0.5));
  float v = clamp((uv.y + 0.96) / 1.92, 0.0, 1.0);
  float py = v * rows;
  float row = floor(py);
  float fy = fract(py);
  float ro = hash21(vec2(row + 1.0, p_seed * 13.7 + 2.3));
  float r1 = hash21(vec2(row + 7.0, p_seed * 5.1 + 4.7));
  float r2 = hash21(vec2(row + 13.0, p_seed * 9.3 + 1.9));
  float uy = fy - 0.5;
  // A knot sits on some planks; the grain bends around it.
  float knotX = (r1 - 0.5) * 1.5;
  float knotY = (r2 - 0.5) * 0.42;
  vec2 kq = vec2((uv.x - knotX) * 1.35, (uy - knotY) * 3.1);
  float kr = length(kq);
  float knot = (1.0 - smoothstep(0.05, 0.34, kr)) * (0.55 + 0.45 * sin(kr * 42.0 + r1 * 6.0));
  float warp = 0.085 * sin(uv.x * 3.3 + ro * 9.0) + 0.045 * sin(uv.x * 7.1 + r2 * 5.0);
  warp += 0.16 * uy * exp(-kr * kr * 3.5);
  vec2 fc = vec2(uv.x * 2.4 + ro * 17.0, (uy + warp) * 6.8 + r1 * 3.0);
  float g = vnoise(fc) * 0.6 + 0.4 * vnoise(fc * vec2(1.7, 2.6));
  float line = smoothstep(0.7, 0.91, g + (knot - 0.5) * 0.2);
  // Top-left catches the light, the lower edge sinks into shade, each board a little different.
  float lit = smoothstep(-1.05, 1.05, uv.x * -0.42 + uv.y * 0.55) * 0.55 + 0.2 + 0.24 * (ro - 0.5) + 0.14 * fy;
  vec3 wood = mix(c1, c0, clamp(lit * 0.62, 0.0, 0.95));
  // Each board's top edge catches a bevel of accent light; the grain lines and knots take accent too.
  float bevel = smoothstep(0.8, 0.97, fy) * (0.55 + 0.45 * g);
  wood = mix(wood, c2, clamp(line * p_grain * 0.36 + knot * p_grain * 0.4 + bevel * 0.62, 0.0, 0.8));
  wood = mix(wood, c1 * 0.62, clamp((0.48 - g) * p_grain * 0.42, 0.0, 0.45));
  // Seams between the rows, a staggered butt joint and two nail heads on most planks.
  float seamY = min(fy, 1.0 - fy) * (1.92 / rows);
  float seam = 1.0 - smoothstep(0.008, 0.022, seamY);
  float jointX = (r2 - 0.5) * 1.35;
  float joint = (1.0 - smoothstep(0.006, 0.017, abs(uv.x - jointX))) * step(0.32, r1);
  vec2 np = vec2(uv.x - jointX, uy * (1.92 / rows));
  float nail = min(length(np - vec2(0.065, 0.0)), length(np + vec2(0.065, 0.0)));
  float nailD = (1.0 - smoothstep(0.012, 0.024, nail)) * step(0.32, r1);
  wood = mix(wood, c1 * 0.42, clamp((seam + joint) * 0.85 + nailD * 0.9, 0.0, 1.0));
  wood = mix(wood, c2, clamp(nailD * 0.45 * p_grain, 0.0, 0.4));
  // Rounded patch edge, with the theme's ink rim where it has one.
  vec2 q = abs(uv) - vec2(0.9);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
  return vec4(inked(wood, d), fill(d));
}`,
});

/** A spectral drink-can contour: sides, lid rim, base arc, collar and pull tab, flickering in bands and glowing. */
export const ghostCan = defineShape({
  name: 'ghostly-can-outline',
  about: 'A spectral drink-can silhouette drawn as a flickering glowing contour with lid ellipse, collar and pull tab.',
  params: { width: 0.13, glow: 0.65, flicker: 0.65, steps: 20, phase: 0, solid: 0 },
  thin: 'width',
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float ellDist(vec2 q, vec2 r) {
  float k = length(q / r);
  if (k < 1e-4) return -min(r.x, r.y);
  return (k - 1.0) * k / max(length(q / (r * r)), 1e-4);
}
vec4 shape(vec2 uv) {
  float rx = 0.4;
  float h = 0.46;
  float ry = 0.115;
  // Sides, lid ellipse, base arc, collar arc and pull tab as one contour distance.
  float d = min(sdSeg(uv, vec2(-rx, -h), vec2(-rx, h)), sdSeg(uv, vec2(rx, -h), vec2(rx, h)));
  d = min(d, abs(ellDist(uv - vec2(0.0, h), vec2(rx, ry))));
  float dBase = min(length(uv - vec2(-rx, -h)), length(uv - vec2(rx, -h)));
  if (uv.y < -h) dBase = abs(ellDist(uv - vec2(0.0, -h), vec2(rx, ry)));
  d = min(d, dBase);
  float collarY = h - 0.105;
  float dCollar = min(length(uv - vec2(-rx, collarY)), length(uv - vec2(rx, collarY)));
  if (uv.y < collarY) dCollar = abs(ellDist(uv - vec2(0.0, collarY), vec2(rx, ry * 0.9)));
  d = min(d, dCollar);
  d = min(d, abs(ellDist(uv - vec2(0.035, h - 0.004), vec2(0.145, 0.048))));
  // Flicker bands blink pieces of the contour out in time steps that wrap with the loop.
  float cells = max(p_steps - 1.0, 1.0);
  float cell = mod(floor(U * max(p_steps, 2.0)), cells);
  float strip = floor(uv.y * 6.5 + uv.x * 3.5 + 14.0);
  float f = hash21(vec2(strip + p_phase * 37.0, cell + p_phase * 19.0));
  float thr = 1.04 - 0.48 * p_flicker;
  float cut = smoothstep(thr, thr + 0.14, f);
  float wmul = 1.0 - 0.65 * cut;
  float w = max(p_width, 0.001) * wmul;
  float edge = stroke(d, w * 0.5) * step(0.015, wmul);
  float soft = 1.0 - clamp(p_solid, 0.0, 1.0);
  float outer = max(d - w * 0.5, 0.0);
  float glowA = soft * p_glow * (halo(outer, 0.24) + 0.45 * halo(outer, 0.12)) * wmul;
  float a = clamp(edge + glowA * 0.6, 0.0, 1.0);
  vec3 lineCol = mix(c1, c0, smoothstep(-h, h * 0.55, uv.y));
  lineCol = mix(lineCol, c2, smoothstep(h - ry, h + ry * 1.1, uv.y));
  vec3 glowCol = mix(c1, c0, smoothstep(-h, h * 0.35, uv.y));
  float share = clamp(edge / max(a, 1e-4), 0.0, 1.0);
  float margin = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  return vec4(mix(glowCol, lineCol, share), a * margin);
}`,
});

/** A glowing elliptical footprint ring on the floor under a can. */
export const ghostFootprint = defineShape({
  name: 'ghostly-can-footprint',
  about: 'A glowing elliptical footprint ring for a can base, flickering in bands around the ellipse.',
  params: { radius: 0.72, flat: 0.32, width: 0.12, glow: 0.65, flicker: 0.65, steps: 20, phase: 0, solid: 0 },
  thin: 'width',
  glsl: `float ellDist(vec2 q, vec2 r) {
  float k = length(q / r);
  if (k < 1e-4) return -min(r.x, r.y);
  return (k - 1.0) * k / max(length(q / (r * r)), 1e-4);
}
vec4 shape(vec2 uv) {
  vec2 rad = vec2(p_radius, p_radius * p_flat);
  float de = ellDist(uv, rad);
  // Flicker bands blink pieces of the ring out in time steps that wrap with the loop.
  float cells = max(p_steps - 1.0, 1.0);
  float cell = mod(floor(U * max(p_steps, 2.0)), cells);
  float strip = floor(uv.x * 4.5 + 9.0);
  float f = hash21(vec2(strip + p_phase * 37.0, cell + p_phase * 19.0));
  float thr = 1.04 - 0.48 * p_flicker;
  float cut = smoothstep(thr, thr + 0.14, f);
  float wmul = 1.0 - 0.65 * cut;
  float w = max(p_width, 0.001) * wmul;
  float edge = stroke(de, w * 0.5) * step(0.015, wmul);
  float soft = 1.0 - clamp(p_solid, 0.0, 1.0);
  float outer = max(abs(de) - w * 0.5, 0.0);
  float glowA = soft * p_glow * (halo(outer, 0.16) + 0.4 * halo(outer, 0.08)) * wmul;
  float a = clamp(edge + glowA * 0.6, 0.0, 1.0);
  vec3 lineCol = mix(c1, c0, smoothstep(-p_flat * p_radius, p_flat * p_radius, -uv.y));
  vec3 glowCol = mix(c0, c2, 0.5 + 0.5 * smoothstep(-0.6, 0.6, uv.y));
  float share = clamp(edge / max(a, 1e-4), 0.0, 1.0);
  float margin = 1.0 - smoothstep(0.86, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(mix(glowCol, lineCol, share), a * margin);
}`,
});
