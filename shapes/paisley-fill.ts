// The paisley pattern shapes of the ambient.paisley-fill effect: a staggered, mirrored repeat of paisley (boteh)
// motifs across the screen. Each motif swells outward in a wave from the effect centre and fills with colour from
// the bottom up. Use with fx.post and `anchored: true`: uv is -1..1 across the screen and the pattern is laid in
// screen-height units (the screen is 2 high) around the anchor.
import { defineShape } from '../core/define.ts';

const PAISLEY_PARAMS = { grow: 1, rows: 3, turn: 0.26, motif: 0.9, curl: 1, ornament: 1, tide: 1, stagger: 0.5 };

// The motif: a plump teardrop body with a tail that sweeps over the top and curls back down. pt is in motif units
// (about 1 across), curl shortens or lengthens the curl. Two small pearl dots and an inner contour are drawn from
// the same silhouette about a scaled centre by the shapes below.
const MOTIF = `float sdPaisley(vec2 pt, float curl) {
  float d = length(pt - vec2(0.02, -0.30)) - 0.60;
  vec2 c = vec2(0.0, 0.28);
  float am = 2.95 * curl;
  for (int i = 0; i < 6; i++) {
    float k = float(i) / 5.0;
    float ang = mix(-0.35, am, k);
    float rad = mix(0.56, 0.28, k);
    float br = mix(0.27, 0.085, k);
    vec2 cp = c + rad * vec2(cos(ang), sin(ang));
    d = min(d, length(pt - cp) - br);
  }
  return d;
}
float sdPearls(vec2 pt, float r) {
  vec2 bc = vec2(0.02, -0.30);
  float d = length(pt - bc) - r * 1.25;
  for (int i = 0; i < 6; i++) {
    float a = -1.5707963 + float(i) * 1.0471976;
    vec2 cp = bc + 0.30 * vec2(cos(a), sin(a));
    d = min(d, length(pt - cp) - r * 0.82);
  }
  return d;
}`;

// The repeat: staggered rows of cells, every other cell mirrored, and the swell progress `e` of this cell from the
// radial wave, its motif scale `sc`, local motif coordinates `m`, edge softness `aa` and fill front `yFront`.
const PATCH = `vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
float ca = cos(p_turn), sa = sin(p_turn);
q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
float pitch = 2.0 / max(p_rows, 1.0);
vec2 g = q / pitch;
g.x += 0.5 * mod(floor(g.y), 2.0);
vec2 cell = floor(g);
vec2 f = fract(g) - 0.5;
if (mod(cell.x + cell.y, 2.0) < 0.5) { f.x = -f.x; }
float full = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
float rr = clamp(length(q) / max(full, 1e-4), 0.0, 1.0);
float h = hash21(cell + 17.0 + PLAY * 41.0);
float wave = p_stagger * max(0.8 * rr + 0.2 * (h - 0.5), 0.0);
float t = clamp(p_grow * (1.0 + 0.9 * p_stagger) - wave, 0.0, 1.0);
float e = t * t * (3.0 - 2.0 * t);
float sc = 0.48 * p_motif * mix(0.10, 1.0, e);
vec2 m = f / max(sc, 1e-4);
float aa = (0.005 + 0.014 * EDGE) / max(sc * pitch, 1e-4);
float yFront = mix(-1.15, 1.15, clamp(p_tide * e, 0.0, 1.0));`;

/** The filled bodies of the paisley motifs: colour rises from the bottom of each teardrop to the fill front. */
export const paisleyFill = defineShape({
  name: 'paisley-fill',
  about: 'Filled paisley teardrops across the screen, each swelling in a wave and filling with colour from the bottom; c1 at the base shading to c0 at the top, with a brighter lip at the rising fill front.',
  params: { ...PAISLEY_PARAMS },
  glsl: `${MOTIF}
vec4 shape(vec2 uv) {
  ${PATCH}
  float d = sdPaisley(m, p_curl);
  float inside = 1.0 - smoothstep(-aa, aa, d);
  float filled = 1.0 - smoothstep(-aa * 0.8, aa * 0.8, m.y - yFront);
  float a = inside * filled * smoothstep(0.0, 0.12, e);
  vec3 col = mix(c1, c0, smoothstep(-0.85, 0.75, m.y));
  float lip = (1.0 - smoothstep(0.0, 0.22, yFront - m.y)) * filled;
  col = mix(col, c0, 0.35 * lip);
  return vec4(col, a);
}`,
});

/** The outlines of each paisley and its inner contour line. */
export const paisleyRim = defineShape({
  name: 'paisley-rim',
  about: 'The outline of every paisley teardrop and a thinner inner contour line following the same shape; c0 for the border, c1 for the inner line.',
  params: { ...PAISLEY_PARAMS },
  glsl: `${MOTIF}
vec4 shape(vec2 uv) {
  ${PATCH}
  float d = sdPaisley(m, p_curl);
  float orn = clamp((p_ornament - 0.4) / 1.0, 0.0, 1.0);
  float wOut = 0.042 * mix(0.7, 1.35, orn);
  float band = 1.0 - smoothstep(-aa, aa, abs(d) - wOut);
  vec2 ic = vec2(0.02, -0.22);
  float k = 0.70;
  float d2 = sdPaisley((m - ic) / k + ic, p_curl) * k;
  float wIn = 0.024 * mix(0.6, 1.35, orn);
  float inner = 1.0 - smoothstep(-aa, aa, abs(d2) - wIn);
  inner *= 1.0 - smoothstep(-aa, aa, d);
  float show = smoothstep(0.01, 0.16, e);
  float a = max(band, inner * 0.9) * show * smoothstep(0.0, 0.12, e);
  vec3 col = mix(c0, c1, inner * (1.0 - band) * 0.85);
  return vec4(col, a);
}`,
});

/** The pearl dots inside each paisley: a centre pearl and six round it. */
export const paisleyDots = defineShape({
  name: 'paisley-pearls',
  about: 'A centre pearl and six pearls round it inside every paisley, appearing as the colour fills up to them; c1 in the centre shading to c0 at the rim.',
  params: { ...PAISLEY_PARAMS },
  glsl: `${MOTIF}
vec4 shape(vec2 uv) {
  ${PATCH}
  float d = sdPaisley(m, p_curl);
  float rDot = 0.060 * p_ornament;
  float dd = sdPearls(m, rDot);
  float inside = 1.0 - smoothstep(-aa, aa, d);
  float dotMask = 1.0 - smoothstep(-aa, aa, dd);
  float filled = 1.0 - smoothstep(-aa * 0.8, aa * 0.8, m.y - yFront);
  float show = smoothstep(0.08, 0.35, e);
  float a = dotMask * inside * filled * show * smoothstep(0.0, 0.12, e);
  float rd = clamp(dd / max(rDot, 1e-4) + 1.0, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.85, rd));
  return vec4(col, a);
}`,
});

/** A soft colour halo around every motif, so the gaps between them are tinted as the colour fills out. */
export const paisleyGlow = defineShape({
  name: 'paisley-glow',
  about: 'A soft halo around each paisley silhouette that grows with the swell, tinting the gaps between motifs; c1 near the motif, c0 farther out.',
  params: { ...PAISLEY_PARAMS },
  glsl: `${MOTIF}
vec4 shape(vec2 uv) {
  ${PATCH}
  float d = sdPaisley(m, p_curl);
  float halo = 1.0 - smoothstep(-0.15, 0.52, d);
  float a = clamp(halo * e * smoothstep(0.0, 0.12, e) * (0.18 + 0.78 * EDGE), 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp((d + 0.25) / 0.75, 0.0, 1.0));
  return vec4(col, a);
}`,
});
