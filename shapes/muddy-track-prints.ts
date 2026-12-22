// Ground marks for a muddy lane: two pressed wheel ruts with chevron tread bars and raised mud shoulders,
// standing muddy water pooled in patches inside the ruts, a trail of boot prints pressed between them, and a clod
// fallback. Coordinates are ground-plane units (right, away); colours come only from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/** Shared helpers: ellipse distance, rounded union and a gentle sideways wander of each rut centreline. */
const COMMON = `float ell(vec2 q, vec2 r) { return (length(q / r) - 1.0) * min(r.x, r.y); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float rutWobble(float x, float lane, float seed) { return (vnoise(vec2(x * 2.3 + seed * 3.7, lane * 5.1)) - 0.5) * 0.09; }
float rutWidthAt(float x, float lane, float seed, float base) { return base * (0.86 + 0.24 * vnoise(vec2(x * 3.6 - seed, lane * 6.3))); }
`;

/**
 * Two parallel wheel ruts rolling across the mud. `head` is the rolling front from -0.06 (not started) to 1.08
 * (past the far end), `tread` the number of chevron tread bars along the stretch, `seed` shifts the grain.
 * c0 is the dark wet trough, c1 the raised mud shoulder, c2 the light crest of the shoulder and tread edges.
 */
export const mudRuts = defineShape({
  name: 'mud-ruts',
  about: 'Two parallel muddy wheel ruts with chevron tread bars and raised mud shoulders, appearing behind a rolling front.',
  params: { half: 2.4, span: 1.3, gauge: 0.76, rutWidth: 0.21, tread: 9, head: 0, seed: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float hl = p_half;
  float x = uv.x * (hl + 0.25);
  float y = uv.y * p_span;
  float xFront = (2.0 * p_head - 1.0) * hl;
  float lane = y >= 0.0 ? 1.0 : -1.0;
  float wob = rutWobble(x, lane, p_seed);
  float q = y - lane * (p_gauge + wob);
  float r = abs(q);
  float w = rutWidthAt(x, lane, p_seed, p_rutWidth);
  float swell = vnoise(vec2(x * 2.7 + p_seed, lane * 7.7));
  float grain = vnoise(vec2(x * 5.3 + p_seed, y * 5.1));
  float lipW = (0.05 + 0.44 * p_rutWidth) * (0.75 + 0.5 * swell);
  float clump = smoothstep(0.60, 0.88, vnoise(vec2(x * 8.1 - p_seed, lane * 3.3)));
  float outer = w + lipW + 0.04 * clump;
  float endFlat = max(max(-x - hl, x - hl), x - xFront + 0.05 * (swell - 0.5));
  float roundEnd = endFlat + 0.42 * r * r / max(outer, 0.001) - 0.03;
  float d = max(r - outer - 0.03 * (swell - 0.5), roundEnd);
  float wall = clamp(r / max(w, 0.001), 0.0, 1.0);
  float pitch = 2.0 * hl / max(1.0, p_tread);
  float phase = x / pitch + 1.15 * wall + lane * 0.35;
  float lug = 1.0 - smoothstep(0.16, 0.22, abs(fract(phase) - 0.5));
  vec3 pit = mix(c0 * 0.50, c0 * 0.86, smoothstep(0.08, 0.82, wall));
  pit *= 0.92 + 0.16 * grain;
  pit = mix(pit, mix(c0, c1, 0.62), 0.90 * lug);
  pit = mix(pit, c1 * 0.94, 0.34 * lug * smoothstep(0.66, 0.96, wall));
  float ridge = 1.0 - abs(2.0 * clamp((r - w) / max(lipW, 0.001), 0.0, 1.0) - 1.0);
  vec3 lip = mix(c1 * 0.86, c1, grain * 0.5 + 0.25);
  lip = mix(lip, c2, 0.58 * smoothstep(0.38, 0.90, ridge));
  lip *= 0.92 + 0.16 * swell;
  float seam = 1.0 - smoothstep(0.0, 0.075, abs(r - w));
  vec3 col = r < w ? pit : lip;
  col = mix(col, c0 * 0.66, 0.38 * seam);
  float duv = d / p_span;
  return vec4(inked(col, duv * 3.0), fillw(duv, 0.08));
}`,
});

/**
 * Muddy water pooled in patches along the bottom of the ruts behind the rolling wheel, with a wet sheen, bright
 * glints and small expanding ripple rings where drops touch it. `head` lags the wheel, `wet` widens the pools.
 * c0 is the water body, c1 its wet sheen, c2 the bright glints and ripple rings.
 */
export const mudPuddles = defineShape({
  name: 'mud-puddles',
  about: 'Irregular patches of muddy water collected inside the wheel ruts, with wet sheen, bright glints and ripples.',
  params: { half: 2.4, span: 1.3, gauge: 0.76, rutWidth: 0.21, head: 0, seed: 1, wet: 0.65 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float hl = p_half;
  float x = uv.x * (hl + 0.25);
  float y = uv.y * p_span;
  float lane = y >= 0.0 ? 1.0 : -1.0;
  float wob = rutWobble(x, lane, p_seed);
  float q = y - lane * (p_gauge + wob);
  float r = abs(q);
  float w = rutWidthAt(x, lane, p_seed, p_rutWidth);
  float xFront = (2.0 * p_head - 1.0) * hl;
  float settle = xFront - 0.28;
  float cap = max(max(-x - hl, x - hl), x - settle);
  float poolW = w * (0.30 + 0.24 * p_wet);
  float brk = vnoise(vec2(x * 1.8 + p_seed * 2.2, lane * 4.7));
  float edgeN = (vnoise(vec2(x * 4.6 - p_seed, lane * 8.3)) - 0.5) * 0.045;
  float d = r - poolW + edgeN;
  d = max(d, (0.52 - 0.14 * p_wet - brk) * 0.5);
  d = max(d, cap + 0.30 * r * r / max(poolW, 0.001));
  float wall = clamp(r / max(poolW, 0.001), 0.0, 1.0);
  vec3 water = mix(c0 * 0.72, c0, smoothstep(0.0, 0.90, wall));
  float swirl = vnoise(vec2(x * 2.1 + p_seed, lane * 5.3));
  water = mix(water, c1, 0.38 * smoothstep(0.40, 0.88, swirl) * (1.0 - 0.35 * wall));
  float band = 1.0 - smoothstep(0.0, 0.34, abs(wall - 0.36));
  float streak = vnoise(vec2(x * 3.6 - p_seed * 2.0, lane * 9.0));
  float glint = band * smoothstep(0.48, 0.74, streak);
  water = mix(water, c2, 0.85 * glint * (0.40 + 0.60 * p_wet));
  float minW = 0.8 * PIXEL * p_span;
  float ringMask = 0.0;
  float spanX = (2.0 * hl - 0.9) / 3.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float id = fi + (lane > 0.0 ? 3.0 : 0.0) + floor(PLAY * 53.0);
    float h1 = hash21(vec2(id, p_seed + 2.0));
    float h2 = hash21(vec2(id + 7.0, p_seed + 5.0));
    float cyc = fract(T * (0.55 + 0.35 * h1) + h2);
    float rad = (0.16 + 0.66 * cyc) * poolW;
    float cx = -hl + 0.45 + (fi + 0.5) * spanX + (h2 - 0.5) * spanX * 0.5;
    float age = smoothstep(0.0, 0.12, cyc) * (1.0 - smoothstep(0.64, 1.0, cyc));
    float rw = max(0.014 + 0.008 * (1.0 - cyc), minW);
    float dd = abs(length(vec2(x - cx, q)) - rad) - rw;
    float ring = (1.0 - smoothstep(0.0, max(0.028, minW), dd)) * age;
    ring *= step(rad + rw * 2.0, poolW * 1.02);
    ringMask = max(ringMask, ring);
  }
  water = mix(water, c2, 0.90 * ringMask);
  float duv = d / p_span;
  return vec4(inked(water, duv * 3.0), fillw(duv, 0.08));
}`,
});

/**
 * A trail of up to seven boot prints stamped into the mud strip between the ruts, appearing one after another as
 * the walker strides along +x. Each print sinks in over a short press, with a dark wet pit, four toes and a raised
 * rim of squeezed-up mud. c0 is the pit, c1 the rim, c2 the wet glint in the pit and on the rim crest.
 */
export const mudPrints = defineShape({
  name: 'mud-prints',
  about: 'A staggered trail of boot prints pressed into soft mud along +x, each sinking in with a dark pit and raised rim.',
  params: { half: 2.4, span: 1.3, foot: 0.84, count: 5, gap: 0.85, lateral: 0.17, stamp0: 0.52, step: 0.2, seed: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float hl = p_half;
  float x = uv.x * (hl + 0.25);
  float y = uv.y * p_span;
  float d = 1.0e3;
  vec3 col = c0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float xc = (fi - 0.5 * (p_count - 1.0)) * p_gap;
    float yc = side * p_lateral;
    float age = T - (p_stamp0 + fi * p_step);
    float grow = clamp(age / 0.085, 0.0, 1.0);
    float press = 1.0 - (1.0 - grow) * (1.0 - grow);
    float live = on * step(0.0, age);
    vec2 base = (vec2(x, y) - vec2(xc, yc)) / p_foot;
    float turn = side * 0.07;
    float cs = cos(turn);
    float sn = sin(turn);
    vec2 lp = vec2(base.x * cs + base.y * sn, -base.x * sn + base.y * cs);
    float sc = 0.78 + 0.22 * press;
    vec2 q = lp / sc;
    float heel = ell(q - vec2(-0.26, 0.0), vec2(0.118, 0.105));
    float arch = ell(q - vec2(-0.10, -0.008), vec2(0.145, 0.058));
    float ball = ell(q - vec2(0.070, 0.015), vec2(0.145, 0.130));
    float pit = smin(smin(heel, arch, 0.050), ball, 0.050);
    float toe = length(q - vec2(0.235, 0.098)) - 0.046;
    toe = min(toe, length(q - vec2(0.275, 0.028)) - 0.044);
    toe = min(toe, length(q - vec2(0.265, -0.042)) - 0.038);
    toe = min(toe, length(q - vec2(0.215, -0.098)) - 0.030);
    pit = min(pit, toe);
    pit += 0.016 * (1.0 - press);
    float rimW = (0.060 + 0.040 * press) * (1.10 - 0.35 * smoothstep(0.0, 0.35, q.x));
    float ws = p_foot * sc;
    float dPit = pit * ws;
    float dOuter = (pit - rimW) * ws;
    float liveD = mix(1.0e3, dOuter, live);
    float inPit = 1.0 - smoothstep(-0.004, 0.004, dPit);
    float rn = clamp(dPit / max(rimW * ws, 0.001), 0.0, 1.0);
    float crest = sin(rn * 3.14159265);
    vec3 pitCol = mix(c0 * 0.40, c0 * 0.88, smoothstep(-0.11, 0.0, dPit));
    float pgleam = smoothstep(0.60, 0.94, vnoise(vec2(x * 15.0 + p_seed, y * 13.0))) * inPit;
    pitCol = mix(pitCol, c2, 0.30 * pgleam);
    pitCol *= 0.92 + 0.16 * vnoise(vec2(x * 9.0 - p_seed, y * 9.0));
    vec3 rimCol = mix(c1 * 0.86, c1, smoothstep(0.0, 0.5, crest));
    rimCol = mix(rimCol, c2, 0.58 * smoothstep(0.35, 0.92, crest));
    rimCol *= 0.90 + 0.18 * vnoise(vec2(x * 11.0 + p_seed, y * 11.0));
    vec3 pcol = mix(rimCol, pitCol, inPit);
    if (liveD < d) {
      d = liveD;
      col = pcol;
    }
  }
  float duv = d / p_span;
  return vec4(inked(col, duv * 3.0), fillw(duv, 0.08));
}`,
});

/**
 * A lumpy clod of wet mud, for hosts that draw a silhouette instead of a mesh. `erode` shrinks it away.
 * c0 is the top of the clod, c1 its shaded underside, c2 a wet highlight.
 */
export const mudClod = defineShape({
  name: 'mud-clod',
  about: 'A lumpy tumbling clod of wet mud that shrinks away as erode rises.',
  params: { erode: 0, lump: 0.6, turn: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_turn * 3.14159265;
  float cs = cos(a);
  float sn = sin(a);
  vec2 q = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
  float rad = 0.58 + p_lump * 0.22 * (0.5 * sin(q.x * 9.0 + PLAY * 6.0) + 0.5 * vnoise(q * 4.0 + 2.0));
  float d = length(q) - rad * (1.0 - 0.85 * clamp(p_erode, 0.0, 1.0));
  vec3 col = mix(c1, c0, smoothstep(-0.45, 0.35, q.y));
  float shine = 1.0 - smoothstep(0.0, 0.38, length(q - vec2(-0.18, 0.22)));
  col = mix(col, c2, 0.55 * shine);
  return vec4(inked(col, d * 2.5), fillw(d, 0.08));
}`,
});
