// Shapes for ambient.pink-wallpaper-shade: a full-frame rose damask wall covering whose paper field, printed
// ornaments, slow pools of shade and slow pools of light are separate screen-space layers (use with fx.post).
import { defineShape } from '../core/define.ts';

// Signed distance helpers used by the damask print. Distances are in motif units unless scaled by the caller.
const PRINT_HELPERS = `float ell(vec2 p, vec2 c, vec2 r, float a) {
  vec2 d = p - c;
  float ca = cos(a), sa = sin(a);
  d = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
  return (length(d / r) - 1.0) * min(r.x, r.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// A symmetric palmette medallion: a plump central bud with a pointed crown, two pairs of swept leaves, a top
// finial and a lower drop. Coordinates are mirrored about x = 0.
float medallion(vec2 m) {
  vec2 mx = vec2(abs(m.x), m.y);
  // Plump central palmette: bulb and pointed crown.
  float d = ell(mx, vec2(0.0, -0.06), vec2(0.30, 0.44), 0.0);
  d = smin(d, ell(mx, vec2(0.0, 0.34), vec2(0.20, 0.32), 0.0), 0.10);
  // Broad acanthus leaves sweeping up and out on each side.
  d = smin(d, ell(mx, vec2(0.35, 0.16), vec2(0.38, 0.185), 0.82), 0.08);
  d = smin(d, ell(mx, vec2(0.48, -0.16), vec2(0.34, 0.155), 0.10), 0.07);
  d = smin(d, ell(mx, vec2(0.24, 0.54), vec2(0.24, 0.115), 1.12), 0.06);
  // Curled scroll lobes at the foot of the leaves.
  float sc = ell(mx, vec2(0.34, -0.48), vec2(0.22, 0.16), -0.30);
  sc = max(sc, -ell(mx, vec2(0.42, -0.42), vec2(0.12, 0.08), -0.30));
  d = smin(d, sc, 0.05);
  // Top finial and lower drop.
  d = smin(d, ell(mx, vec2(0.0, 0.84), vec2(0.085, 0.14), 0.0), 0.05);
  d = smin(d, ell(mx, vec2(0.0, -0.66), vec2(0.10, 0.16), 0.0), 0.07);
  // Slim openwork veins cut through the leaves and heart, keeping the lobes bold.
  d = max(d, -ell(mx, vec2(0.0, 0.0), vec2(0.085, 0.20), 0.0));
  d = max(d, -ell(mx, vec2(0.38, 0.17), vec2(0.20, 0.045), 0.82));
  d = max(d, -ell(mx, vec2(0.50, -0.17), vec2(0.18, 0.040), 0.10));
  d = max(d, -ell(mx, vec2(0.25, 0.55), vec2(0.12, 0.032), 1.12));
  return d;
}
// A four-petalled rosette on the positive quadrant: evaluating it on abs(f) yields a symmetric quatrefoil.
float quatrefoil(vec2 p) {
  float d = ell(p, vec2(0.0, 0.0), vec2(0.30, 0.30), 0.0);
  d = min(d, ell(p, vec2(0.50, 0.0), vec2(0.30, 0.25), 0.0));
  d = min(d, ell(p, vec2(0.0, 0.50), vec2(0.25, 0.30), 0.0));
  d = max(d, -ell(p, vec2(0.0, 0.0), vec2(0.15, 0.15), 0.0));
  return d;
}`;

/** The paper field: tonal vertical stripe pairs, fine fibres and flecks, and a soft top-to-bottom tone drift. */
export const wallpaperPaper = defineShape({
  name: 'wallpaper-paper',
  about: 'An opaque rose paper field with tonal vertical stripes, a fine pinstripe, vertical paper fibres and flecks.',
  params: { stripes: 4, grain: 0.5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float hasStripes = step(0.001, p_stripes);
  float s = (uv.x * 0.5 + 0.5) * max(p_stripes, 0.001) + p_seed * 0.37;
  float f = fract(s);
  float band = smoothstep(0.03, 0.11, f) - smoothstep(0.48, 0.56, f);
  float pin = 1.0 - smoothstep(0.0, 0.028, abs(f - 0.015));
  vec3 lightBand = mix(c0, c1, 0.10);
  vec3 deepBand = mix(c0, c1, 0.46);
  vec3 plain = mix(c0, c1, 0.28);
  vec3 col = mix(deepBand, lightBand, band);
  col = mix(plain, col, hasStripes);
  col = mix(col, c1, 0.55 * pin * hasStripes);
  // Vertical paper fibres plus a little speckle, softly breaking the flat tone.
  float fib = vnoise(vec2(q.x * 17.0, q.y * 1.7 + 3.0)) * 0.58 + vnoise(vec2(q.x * 41.0 + 9.0, q.y * 3.1)) * 0.42;
  float fleck = hash21(floor(q * 46.0) + 5.0);
  float g = (fib - 0.5) * 0.62 + (fleck - 0.5) * 0.24;
  col *= 1.0 + g * p_grain * 0.20;
  col *= 0.95 + 0.09 * smoothstep(-1.0, 1.0, uv.y);
  return vec4(col, 1.0);
}`,
});

/** The printed damask: alternating medallions and small rosettes in a checkerboard repeat, with inner contours. */
export const wallpaperDamask = defineShape({
  name: 'wallpaper-damask',
  about: 'A checkerboard repeat of palmette medallions and four-petalled rosettes printed on the paper, with inner contour lines, rim bands and pearl dots.',
  params: { rows: 3, motif: 1, ornament: 1, seed: 0 },
  glsl: `${PRINT_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float rowsN = max(1.0, floor(p_rows + 0.5));
  float pitch = 2.0 / rowsN;
  vec2 g = q / pitch + p_seed * vec2(3.1, 1.9);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float parity = mod(cell.x + cell.y, 2.0);
  float orn = max(p_ornament, 0.2);
  vec3 col = c0;
  float a = 0.0;
  if (parity < 0.5) {
    // Large medallion cell.
    float ms = 0.47 * max(p_motif, 0.2);
    vec2 m = f / ms;
    float dM = medallion(m) * ms * pitch;
    float body = fillw(dM, 0.11);
    float inner = fillw(dM + 0.048, 0.06);
    float rimMask = body - inner;
    vec2 mx = vec2(abs(m.x), m.y);
    float pr = 0.036 * (0.55 + 0.45 * orn);
    float bud = ell(mx, vec2(0.0, 0.01), vec2(0.050, 0.105) * (0.65 + 0.35 * orn), 0.0);
    float dp = min(bud * ms * pitch, 9.0);
    dp = min(dp, (length(mx - vec2(0.61, 0.44)) - pr) * ms * pitch);
    dp = min(dp, (length(mx - vec2(0.82, -0.13)) - pr * 0.85) * ms * pitch);
    dp = min(dp, (length(mx - vec2(0.35, 0.76)) - pr * 0.80) * ms * pitch);
    dp = min(dp, (length(mx - vec2(0.0, 0.86)) - pr * 0.80) * ms * pitch);
    dp = min(dp, (length(mx - vec2(0.0, -0.65)) - pr * 0.70) * ms * pitch);
    float pearlMask = fillw(dp, 0.022) * body;
    vec3 motifCol = mix(c0, c1, 0.06 + 0.09 * smoothstep(-0.9, 0.9, m.y));
    motifCol = mix(motifCol, c1, 0.50 * rimMask);
    motifCol = mix(motifCol, c2, clamp(pearlMask, 0.0, 1.0));
    if (body > 0.002) { col = motifCol; a = body; }
  } else {
    // Small rosette cell.
    float rs = 0.41 * (0.68 + 0.32 * orn);
    vec2 cm = abs(f) / max(rs, 0.08);
    float dR = quatrefoil(cm) * rs * pitch;
    float body = fillw(dR, 0.07);
    float inner = fillw(dR + 0.036, 0.04);
    float rimMask = body - inner;
    vec2 mc = vec2(abs(f.x), abs(f.y)) / (rs * pitch);
    float dotMask = fillw((length(mc) - 0.115) * rs * pitch, 0.018);
    float eyeDist = min(length(abs(f) / (rs * pitch) - vec2(0.52, 0.0)), length(abs(f) / (rs * pitch) - vec2(0.0, 0.52))) - 0.088;
    float eyeMask = fillw(eyeDist * rs * pitch, 0.014) * body;
    vec3 rosCol = mix(c0, c1, 0.10);
    rosCol = mix(rosCol, c1, 0.50 * rimMask);
    rosCol = mix(rosCol, c2, clamp(dotMask + eyeMask, 0.0, 1.0));
    if (body > 0.002) { col = rosCol; a = body; }
  }
  return vec4(col, a);
}`,
});

/** The slow deep shade: a broad drifting pool of darker tone, corner shade and a tidal breath in depth. */
export const wallpaperShade = defineShape({
  name: 'wallpaper-shade',
  about: 'A broad soft pool of deep shade that drifts across the wall and breathes in depth, plus gentle shade gathering in the corners.',
  params: { phase: 0, depth: 0.6, drift: 1, width: 0.9, angle: 0.32, seed: 0, bands: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float t = 6.2831853 * p_phase;
  float ph = p_seed * 6.2831853;
  float ca = cos(p_angle), sa = sin(p_angle);
  float u = ca * q.x + sa * q.y;
  float center = p_drift * 0.95 * sin(t + ph);
  float w = max(p_width, 0.12);
  float side = 1.0 - smoothstep(-w, w, u - center);
  float pool = side * side * (3.0 - 2.0 * side);
  float tide = 0.5 + 0.5 * cos(t + ph * 0.5 - 0.4);
  float vig = smoothstep(0.72, 1.72, length(q * vec2(0.66, 0.94)));
  float sh = p_depth * (0.22 * vig + 0.82 * pool * (0.55 + 0.45 * tide) + 0.12 * (0.35 + 0.65 * tide));
  sh = clamp(sh, 0.0, 1.0);
  if (p_bands > 0.0) sh = floor(sh * p_bands + 0.5) / p_bands;
  vec3 col = mix(c0, c1, clamp(0.03 + 0.18 * pool + 0.10 * tide, 0.0, 1.0));
  return vec4(col, sh * 0.72);
}`,
});

/** The slow light: a broad drifting pool of lighter tone on the far side of the shade, with a gentle upper breath. */
export const wallpaperBloom = defineShape({
  name: 'wallpaper-bloom',
  about: 'A broad soft pool of light tone that drifts on the opposite side of the shade pool and lifts the top of the wall.',
  params: { phase: 0, strength: 0.55, drift: 1, width: 0.9, angle: 0.32, seed: 0, bands: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float t = 6.2831853 * p_phase;
  float ph = p_seed * 6.2831853;
  float ca = cos(p_angle), sa = sin(p_angle);
  float u = ca * q.x + sa * q.y;
  float center = -p_drift * 0.95 * sin(t + ph);
  float w = max(p_width, 0.12);
  float side = smoothstep(-w, w, u - center);
  float pool = side * side * (3.0 - 2.0 * side);
  float tide = 0.5 + 0.5 * cos(t + ph * 0.5 - 0.4);
  float top = smoothstep(-0.9, 1.0, uv.y);
  float lift = p_strength * (0.84 * pool * (0.55 + 0.45 * tide) + 0.14 * (0.45 + 0.55 * tide) * top);
  lift = clamp(lift, 0.0, 1.0);
  if (p_bands > 0.0) lift = floor(lift * p_bands + 0.5) / p_bands;
  vec3 col = mix(c1, c0, clamp(0.32 + 0.46 * pool + 0.24 * tide, 0.0, 1.0));
  return vec4(col, lift * 0.46);
}`,
});
