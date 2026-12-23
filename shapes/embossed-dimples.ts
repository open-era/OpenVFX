// Shapes for ambient.embossed-dimples: a swatch of pebbled leather lying on the ground, rows of round pressed
// dimples with raised embossed lips, glossy highlights on those lips, and a waxed sheen sweeping across the hide.
import { defineShape } from '../core/define.ts';

// Shared helpers: aspect-correct hide coordinates (the quad is 2 high and ASPECT wide), pebbled grain, a rounded
// panel distance and the pressed relief that the dimple bowls, their lips and the rim highlights all read from.
const HELPERS = `
float hideSd(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float pebbleH(vec2 p) {
  float a = vnoise(p);
  float b = vnoise(p * 2.03 + vec2(7.3, 3.1));
  return a * 0.70 + b * 0.30;
}

vec3 hideColor(vec2 q, float grain, float salt, float soft) {
  vec2 L = vec2(-0.55, 0.835);
  float freq = 19.0 + 11.0 * grain;
  vec2 p = q * freq + vec2(salt * 43.7, salt * 17.3);
  float h0 = pebbleH(p);
  float h1 = pebbleH(p + L * 0.5);
  float slope = h0 - h1;
  float fine = 0.14 + 0.86 * soft;
  float gl = clamp(0.50 + slope * (1.55 * grain * fine + 0.55), 0.0, 1.0);
  float wrinkle = vnoise(q * vec2(2.3, 1.1) + vec2(salt * 6.1, 2.7)) - 0.5;
  float fold = fbm(q * 1.15 + vec2(salt * 8.3, 3.9));
  float crease = (1.0 - smoothstep(0.0, 0.045, abs(fold - 0.52)));
  float pore = smoothstep(0.89, 1.0, vnoise(p * 1.75 + 3.7)) * soft;
  float band = floor(gl * 3.0 + 0.5) / 3.0;
  float lit = mix(band, gl, soft);
  vec3 col = mix(c1, c0, 0.24 + 0.62 * lit);
  col *= 1.0 + wrinkle * 0.16 * grain;
  col *= 1.0 - crease * 0.10 * grain * (0.35 + 0.65 * soft);
  col *= 1.0 - pore * 0.14 * grain;
  col = mix(col, c2, 0.12 * smoothstep(0.66, 0.96, gl) * grain * soft);
  return col;
}
`;

const GRID = `
vec2 dimGridHalf() { return vec2(ASPECT, 1.0) * 0.94 - vec2(0.30, 0.30); }
vec2 dimCellSize() { return 2.0 * dimGridHalf() / vec2(max(p_cols, 1.0), max(p_rows, 1.0)); }

float dimLocal(vec2 cf) {
  float rowFromTop = (p_rows - 1.0) - cf.y;
  float colFrac = cf.x / max(p_cols - 1.0, 1.0);
  float denom = max((p_rows - 1.0) + p_stagger, 0.001);
  float delay = (rowFromTop + colFrac * p_stagger) / denom;
  return clamp((p_sweep * (1.0 + p_pressDur) - delay) / max(p_pressDur, 0.02), 0.0, 1.0);
}

float dimEase(float local) { return 1.0 - pow(1.0 - local, 3.0); }

float dimPress(float local) {
  float k = local - 1.0;
  return clamp(1.0 + 2.70158 * k * k * k + 1.70158 * k * k, 0.0, 1.16) * step(0.0001, local);
}

float dimHeight(vec2 q) {
  vec2 gHalf = dimGridHalf();
  vec2 cell = dimCellSize();
  vec2 ci = floor((q + gHalf) / cell);
  if (ci.x < 0.0 || ci.y < 0.0 || ci.x > p_cols - 1.0 || ci.y > p_rows - 1.0) return 0.0;
  float local = dimLocal(ci);
  if (local <= 0.0) return 0.0;
  vec2 cc = (ci + 0.5) * cell - gHalf;
  vec2 d = q - cc;
  float cellR = 0.5 * min(cell.x, cell.y);
  float ease = dimEase(local);
  float press = dimPress(local);
  float grow = mix(0.32, 1.0, ease);
  float R = cellR * p_dimple * grow;
  float lipW = min(R * (0.14 + 0.30 * p_lip), max(0.95 * cellR * grow - R, 0.02 * cellR));
  float rr = length(d);
  float rn = rr / max(R, 1e-4);
  float bowl = max(1.0 - rn * rn, 0.0);
  float lt = clamp((rr - R) / max(lipW, 1e-4), 0.0, 1.0);
  float sl = sin(lt * 3.14159265);
  float lipB = sl * sl;
  float h = -cellR * 0.42 * p_depth * press * bowl * bowl;
  h += cellR * 0.085 * p_lip * press * lipB * grow;
  float pf = clamp((cellR - rr) / max(cellR - R * 1.02, 1e-4), 0.0, 1.0);
  pf = pf * pf * (3.0 - 2.0 * pf);
  h += cellR * 0.12 * p_lip * press * pf * grow;
  return h;
}
`;

/** The leather swatch itself: pebbled hide, burnished cut edge and a saddle stitched border. */
export const embossedHidePanel = defineShape({
  name: 'embossed-hide-panel',
  about: 'A rounded swatch of pebbled leather lying flat on the ground, with a burnished edge and saddle stitching round the border.',
  params: { grain: 1, salt: 0.5, stitch: 16 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 ext = vec2(ASPECT, 1.0) * 0.94;
  float corner = 0.26;
  float soft = step(0.2, EDGE);
  float d = hideSd(q, ext, corner);
  float cov = fillw(d, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  float ins = -d;
  float ex = 0.006;
  vec2 g = vec2(
    hideSd(q + vec2(ex, 0.0), ext, corner) - hideSd(q - vec2(ex, 0.0), ext, corner),
    hideSd(q + vec2(0.0, ex), ext, corner) - hideSd(q - vec2(0.0, ex), ext, corner));
  g = normalize(g + vec2(1e-5));
  float bevel = dot(g, vec2(-0.55, 0.835));
  vec3 col = hideColor(q, p_grain, p_salt, soft);
  // Burnished cut edge: a darker rim with a lit bevel on the light-facing sides.
  float edgeBand = (1.0 - smoothstep(0.0, 0.12, ins));
  col *= 1.0 - 0.28 * edgeBand * (0.55 + 0.45 * (1.0 - 0.5 * (bevel + 1.0)));
  col = mix(col, c2, 0.42 * edgeBand * smoothstep(0.05, 0.85, bevel) * (0.45 + 0.55 * soft));
  col *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.04, ins));
  // Saddle stitch just inside the edge: a pressed groove with a waxed thread lying in it.
  float inset = 0.145;
  vec2 inner = ext - vec2(inset);
  float ic = max(corner - inset, 0.02);
  float sdSt = hideSd(q, inner, ic);
  float sx = abs(q.x) / ext.x;
  float sy = abs(q.y) / ext.y;
  float along = sx > sy ? q.y : q.x;
  float period = 2.0 * ext.x / max(p_stitch, 1.0);
  float ph = fract(along / max(period, 1e-3) + 0.17 + p_salt * 0.5);
  float dash = 1.0 - smoothstep(0.25, 0.33, abs(ph - 0.5));
  float sw = 0.017;
  float groove = (1.0 - smoothstep(0.0, sw * 2.6, abs(sdSt))) * dash;
  col *= 1.0 - 0.26 * groove * (0.45 + 0.55 * soft) - 0.14 * groove * (1.0 - soft);
  float th = mix(step(abs(sdSt), sw), 1.0 - smoothstep(sw * 0.72, sw * 1.35, abs(sdSt)), soft) * dash;
  vec3 thread = mix(c2, c0, 0.22);
  col = mix(col, thread, th);
  col *= 1.0 - 0.16 * th * smoothstep(0.6, 1.0, abs(sin(along / max(period, 1e-3) * 19.0)));
  return vec4(inked(clamp(col, 0.0, 1.0), d), cov);
}`,
});

/** Rows of round pressed dimples with raised embossed lips and a puffed surround, pressing in row by row. */
export const embossedHideDimples = defineShape({
  name: 'embossed-hide-dimples',
  about: 'Rows of round pressed dimples with raised embossed lips and puffed surrounds, appearing row by row across the hide.',
  params: { rows: 3, cols: 5, dimple: 0.62, depth: 0.85, lip: 0.75, gloss: 0.8, grain: 1, salt: 0.5, sweep: 0, pressDur: 0.2, stagger: 0.45 },
  glsl: `${HELPERS}${GRID}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 gHalf = dimGridHalf();
  vec2 cell = dimCellSize();
  vec2 ci = floor((q + gHalf) / cell);
  if (ci.x < 0.0 || ci.y < 0.0 || ci.x > p_cols - 1.0 || ci.y > p_rows - 1.0) return vec4(0.0);
  float local = dimLocal(ci);
  if (local <= 0.0) return vec4(0.0);
  vec2 cc = (ci + 0.5) * cell - gHalf;
  vec2 d = q - cc;
  float cellR = 0.5 * min(cell.x, cell.y);
  float rr = length(d);
  float cov = fillw(rr - cellR, 0.55);
  if (cov <= 0.0) return vec4(0.0);
  float soft = step(0.2, EDGE);
  float ease = dimEase(local);
  float press = dimPress(local);
  float grow = mix(0.32, 1.0, ease);
  float R = cellR * p_dimple * grow;
  float lipW = min(R * (0.14 + 0.30 * p_lip), max(0.95 * cellR * grow - R, 0.02 * cellR));
  float rn = rr / max(R, 1e-4);
  float bowl = max(1.0 - rn * rn, 0.0);
  float lt = clamp((rr - R) / max(lipW, 1e-4), 0.0, 1.0);
  float sl = sin(lt * 3.14159265);
  float lipB = sl * sl;
  vec2 Ldir = vec2(-0.55, 0.835);
  float side = dot(d / max(rr, 1e-4), Ldir);
  // Relief shading from the shared height field along the key light.
  float e = 0.016;
  float slope = (dimHeight(q) - dimHeight(q + Ldir * e)) / e;
  float litFull = clamp(0.5 + slope * 0.72, 0.0, 1.0);
  float lit = mix(floor(litFull * 2.0 + 0.5) * 0.5, litFull, soft);
  vec3 col = hideColor(q, p_grain, p_salt, soft);
  float dl = lit - 0.5;
  float amp = mix(0.62, 1.05, soft);
  col *= 1.0 + dl * amp;
  // The pressed bowl sits in soft occlusion; the raised lip and lit slopes catch the accent colour.
  float hollow = bowl * bowl * p_depth * min(press, 1.0);
  col *= 1.0 - hollow * (0.20 + 0.10 * (1.0 - soft));
  float lipMask = smoothstep(0.02, 0.40, lipB);
  float hi = smoothstep(0.68, 0.93, lit);
  col = mix(col, c2, 0.50 * hi * (0.12 + 0.88 * lipMask) * (0.85 + 0.15 * soft));
  float sideHit = smoothstep(-0.15, 0.85, side);
  col = mix(col, c2, 0.32 * lipB * sideHit * (0.55 + 0.45 * p_lip) * min(press, 1.1));
  // Shaded outer foot of the lip.
  col *= 1.0 - 0.16 * lipB * (1.0 - sideHit) * p_depth * min(press, 1.0);
  return vec4(clamp(col, 0.0, 1.0), cov);
}`,
});

/** Glossy highlights along the raised lips and the far inner wall of each dimple, winking as it presses in. */
export const embossedHideRims = defineShape({
  name: 'embossed-hide-rims',
  about: 'Glossy highlights on the raised lips and far inner walls of the dimples, with a quick wink as each dimple presses in.',
  params: { rows: 3, cols: 5, dimple: 0.62, depth: 0.85, lip: 0.75, gloss: 0.8, grain: 1, salt: 0.5, sweep: 0, pressDur: 0.2, stagger: 0.45 },
  glsl: `${HELPERS}${GRID}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 gHalf = dimGridHalf();
  vec2 cell = dimCellSize();
  vec2 ci = floor((q + gHalf) / cell);
  if (ci.x < 0.0 || ci.y < 0.0 || ci.x > p_cols - 1.0 || ci.y > p_rows - 1.0) return vec4(0.0);
  float local = dimLocal(ci);
  if (local <= 0.0) return vec4(0.0);
  vec2 cc = (ci + 0.5) * cell - gHalf;
  vec2 d = q - cc;
  float cellR = 0.5 * min(cell.x, cell.y);
  float rr = length(d);
  if (rr > cellR) return vec4(0.0);
  float soft = step(0.2, EDGE);
  float ease = dimEase(local);
  float press = dimPress(local);
  float grow = mix(0.32, 1.0, ease);
  float R = cellR * p_dimple * grow;
  float lipW = min(R * (0.14 + 0.30 * p_lip), max(0.95 * cellR * grow - R, 0.02 * cellR));
  float rn = rr / max(R, 1e-4);
  float lt = clamp((rr - R) / max(lipW, 1e-4), 0.0, 1.0);
  float sl = sin(lt * 3.14159265);
  float lipB = sl * sl;
  float side = dot(d / max(rr, 1e-4), vec2(-0.55, 0.835));
  // Crest of the lip on its lit half, a broader sheen on the lit slope, and a glint on the far inner bowl wall.
  float crest = smoothstep(0.84, 0.97, lipB) * smoothstep(0.05, 0.70, side);
  float slopeHi = lipB * smoothstep(0.15, 0.85, side) * (1.0 - smoothstep(0.80, 0.97, lipB));
  float inner = smoothstep(0.58, 0.78, rn) * (1.0 - smoothstep(0.84, 1.0, rn)) * smoothstep(0.10, 0.80, -side);
  // A quick bright wink while the dimple is first pressed, settling to a steady soft gloss.
  float pop = sin(3.14159265 * local);
  pop = pop * pop;
  float wet = p_gloss * (0.42 + 0.40 * min(press, 1.15) + 1.15 * pop * (1.0 - 0.35 * ease));
  float k = clamp(wet * (0.55 * slopeHi + 1.0 * crest + 0.45 * inner), 0.0, 1.0);
  k = mix(floor(k * 3.0 + 0.5) / 3.0, k, soft);
  vec3 col = mix(c2, c0, smoothstep(0.12, 0.58, k));
  col = mix(col, c1, smoothstep(0.55, 0.95, k));
  float a = mix(step(0.30, k), smoothstep(0.10, 0.72, k), soft);
  return vec4(clamp(col, 0.0, 1.0), a);
}`,
});

/** A soft diagonal band of waxed light sweeping across the hide and catching its pebble grain. */
export const embossedHideSheen = defineShape({
  name: 'embossed-hide-sheen',
  about: 'A soft diagonal gloss of waxed light sweeping across the leather and glinting on its pebble grain.',
  params: { grain: 1, salt: 0.5, sweep: 0, gloss: 0.8 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 ext = vec2(ASPECT, 1.0) * 0.94;
  float corner = 0.26;
  float soft = step(0.2, EDGE);
  float pd = hideSd(q, ext - vec2(0.045), max(corner - 0.045, 0.02));
  float cov = fillw(pd, 0.75);
  if (cov <= 0.0) return vec4(0.0);
  vec2 dir = vec2(0.86, 0.51);
  float s = dot(q, dir);
  float s0 = mix(-1.85, 1.85, clamp(p_sweep, 0.0, 1.0));
  float w = soft > 0.5 ? (0.38 + 0.08 * p_grain) : (0.12 + 0.15 * p_gloss);
  float x = (s - s0) / w;
  float band = exp(-x * x * 1.9);
  float gAmt = 0.35 + 0.65 * p_gloss;
  float base = band * gAmt;
  vec3 col;
  float a;
  if (soft > 0.5) {
    vec2 gp = q * (19.0 + 11.0 * p_grain) + vec2(p_salt * 43.7, p_salt * 17.3);
    float g0 = pebbleH(gp);
    float sp = smoothstep(0.52, 0.86, 0.65 * vnoise(gp * 0.25 + vec2(4.1, 2.3)) + 0.35 * g0);
    float kk = clamp(base * (0.72 + 0.28 * sp), 0.0, 1.0);
    col = mix(c2, c0, smoothstep(0.06, 0.58, kk));
    col = mix(col, c1, smoothstep(0.55, 0.96, kk));
    a = clamp(base * (0.32 + 0.18 * sp), 0.0, 0.52);
  } else {
    float kf = clamp(base, 0.0, 1.0);
    col = mix(c2, c0, smoothstep(0.28, 0.56, kf));
    col = mix(col, c1, smoothstep(0.66, 0.90, kf));
    a = step(0.30, kf);
  }
  return vec4(clamp(col, 0.0, 1.0), a * cov);
}`,
});
