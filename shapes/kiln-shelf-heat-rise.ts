// Shapes for fire.kiln-shelf-heat-rise: stacked refractory kiln shelves, their corner posts, the rising heat
// veils that climb through the shelf gaps, and the wavy heat ripples above the stack.
import { defineShape } from '../core/define.ts';

/** One horizontal refractory kiln shelf slab: lit top face, shaded front edge and warm glow along the underside. */
export const kilnShelf = defineShape({
  name: 'kiln-shelf',
  about: 'A horizontal kiln shelf slab with a lit top face, a shaded front edge and a warm glowing underside.',
  params: { hot: 0.8, grain: 0.4, solid: 0, bevel: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  // Rounded slab silhouette inset so the ink outline and soft edge sit inside the quad.
  float r = mix(0.18, 0.36, clamp(p_bevel, 0.0, 1.0));
  vec2 b = abs(uv) - vec2(0.88, 0.74) + r;
  float sd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r;
  float body = fill(sd);

  // Upper band is the lit shelf top; the lower part is the darker front edge.
  float top = smoothstep(-0.3, 0.18, uv.y);
  vec3 col = mix(c1, c0, top);
  // Fine refractory speckle, stable per shelf.
  float sp = hash21(floor(uv * vec2(15.0, 7.0) + p_grain * 13.0));
  col *= 1.0 - 0.16 * (1.0 - S) * step(0.78, sp);
  // Thin highlight running along the bevel between top and front face.
  float rim = 1.0 - smoothstep(0.0, 0.09, abs(uv.y + 0.08));
  col = mix(col, c2, rim * 0.6);
  // Warm underglow along the lower lip where the hot shelf below heats the slab.
  float hot = clamp(p_hot, 0.0, 1.5);
  float under = 1.0 - smoothstep(-0.82, -0.42, uv.y);
  col = mix(col, c2, under * sqrt(under) * clamp(hot * 0.92, 0.0, 1.0));
  // Soft themes keep a warm halo just under the slab; flat themes stay crisp.
  float glow = (1.0 - S) * EDGE * 0.5 * hot * halo(max(sd, 0.0), 0.1);
  return vec4(inked(col, sd), max(body, glow));
}`,
});

/** One wavy heat strand across a rising veil quad. */
const VEIL_STAND = `float heatStrand(float x, float y, float off, float ph, float turb) {
  float grow = 0.62 + 0.38 * (0.5 + 0.5 * y);
  float bend = sin(y * 2.2 - ph + off) + 0.35 * sin(y * 4.7 - ph * 1.4 + off * 2.1) * turb;
  float cx = 0.42 * (off - 1.0) + 0.09 * grow * bend;
  float w = mix(0.2, 0.32, 0.5 + 0.5 * y);
  return 1.0 - smoothstep(0.0, w, abs(x - cx));
}`;

/** Rising heat inside one shelf gap: wavy warm strands that thin toward the top of the column. */
export const kilnHeatVeil = defineShape({
  name: 'kiln-heat-veil',
  about: 'Rising heat strands between kiln shelves: hot c0 cores inside c1 veins on a c2 shade, thinning as they climb.',
  params: { cycles: 2, phase: 0, turb: 1, density: 1, solid: 0 },
  thin: '',
  glsl: `${VEIL_STAND}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = 6.2831853 * U * cyc + p_phase;
  float turb = clamp(p_turb, 0.0, 2.0);
  float y = uv.y;
  float a1 = heatStrand(uv.x, y, 0.0, ph, turb);
  float a2 = heatStrand(uv.x, y, 1.0, ph + 2.1, turb);
  float a3 = heatStrand(uv.x, y, 2.0, ph + 4.2, turb);
  float heat = clamp(max(a1, max(a2, a3)), 0.0, 1.0);
  float core = clamp(a1 * a2 + a2 * a3 + a1 * a3, 0.0, 1.0);
  // Rise begins at the hot shelf lip below and dissolves at the top of the column.
  float vm = smoothstep(-1.0, -0.7, y) * (1.0 - smoothstep(-0.05, 0.86, y));
  float xm = 1.0 - smoothstep(0.78, 0.99, abs(uv.x));
  vec3 col = mix(c2, c1, heat);
  col = mix(col, c0, smoothstep(0.08, 0.8, core));
  float dens = clamp(p_density, 0.0, 1.6);
  float softA = clamp(heat * vm * xm * dens * 0.86, 0.0, 1.0);
  // Flat themes: crisp solid rising ribbons instead of translucent haze.
  float flatA = step(0.55, heat) * step(0.3, vm) * step(0.05, xm);
  return vec4(col, mix(softA, flatA, S));
}`,
});

/** A corner kiln post between two shelves: a short refractory cylinder lit from the hot side. */
export const kilnPost = defineShape({
  name: 'kiln-post',
  about: 'A short cylindrical kiln post between shelves: lit face c0, shaded face c1 and a hot c2 rim.',
  params: { hot: 0.7, grain: 0.3, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 b = abs(uv) - vec2(0.38, 0.88);
  float sd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.12;
  float body = fill(sd);
  // Cylinder shading across the width plus a brighter cap at the top.
  float lit = 1.0 - smoothstep(-0.5, 0.55, uv.x);
  vec3 col = mix(c1, c0, lit);
  float cap = 1.0 - smoothstep(0.0, 0.1, abs(uv.y - 0.72));
  col = mix(col, c2, cap * 0.55);
  float hot = clamp(p_hot, 0.0, 1.5);
  float foot = 1.0 - smoothstep(-0.86, -0.15, uv.y);
  col = mix(col, c2, foot * clamp(hot * 0.7, 0.0, 1.0));
  float band = 1.0 - smoothstep(0.0, 0.07, abs(uv.y + 0.1));
  col *= 1.0 - 0.22 * band * (1.0 - 0.5 * S);
  float sp = hash21(floor(uv * vec2(9.0, 12.0) + p_grain * 11.0));
  col *= 1.0 - 0.14 * (1.0 - S) * step(0.8, sp);
  return vec4(inked(col, sd), body);
}`,
});

/** One curling heat ripple strand. */
const RIPPLE_LINE = `float rippleLine(float x, float y, float off, float ph, float turb) {
  float taper = sqrt(max(0.0, 1.0 - y * y));
  float sway = (sin(y * 1.9 + off * 1.7 - ph) + 0.22 * turb * sin(y * 3.6 - ph * 1.2 + off)) * taper;
  float cx = 0.34 * sway + (off - 1.3) * 0.26;
  return 1.0 - smoothstep(0.0, 0.15, abs(x - cx));
}`;

/** Wavy rising heat ripples above the stack: the ordinary fallback of the heat-haze warp. */
export const kilnHeatRipples = defineShape({
  name: 'kiln-heat-ripples',
  about: 'Short wavy rising heat ripples above a kiln stack: c0 warm lines over a c2 soft edge.',
  params: { cycles: 2, phase: 0, turb: 1, density: 1, solid: 0 },
  thin: '',
  glsl: `${RIPPLE_LINE}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = 6.2831853 * U * cyc + p_phase;
  float turb = clamp(p_turb, 0.0, 2.0);
  float l1 = rippleLine(uv.x, uv.y, 0.0, ph, turb);
  float l2 = rippleLine(uv.x, uv.y, 1.3, ph + 2.1, turb);
  float l3 = rippleLine(uv.x, uv.y, 2.6, ph + 4.2, turb);
  float lines = clamp(max(l1, max(l2, l3)), 0.0, 1.0);
  float vm = (1.0 - smoothstep(0.84, 0.99, abs(uv.y))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.x)));
  float dens = clamp(p_density, 0.0, 1.6);
  vec3 col = mix(c1, c0, smoothstep(0.35, 0.9, lines));
  col = mix(col, c2, smoothstep(0.82, 0.98, lines));
  float softA = clamp(lines * vm * dens * 0.56, 0.0, 1.0);
  float flatA = step(0.5, lines) * step(0.3, vm);
  return vec4(col, mix(softA, flatA, S));
}`,
});
